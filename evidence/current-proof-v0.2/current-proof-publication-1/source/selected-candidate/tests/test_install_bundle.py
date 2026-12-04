import hashlib
import json
import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch
import zipfile
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
import install_bundle
from install_bundle import install,restore,inventory,identity

def bundle(path,extra=None,version=b'0.2.0\n'):
    files={'SKILL.md':b'---\nname: 10k-websites\n---\nfixture\n','VERSION':version}
    manifest={'schema_version':1,'scope':'LIGHTWEIGHT_SKILL','files':{name:hashlib.sha256(data).hexdigest() for name,data in files.items()}}
    with zipfile.ZipFile(path,'x') as output:
        for name,data in files.items():output.writestr('10k-websites/'+name,data)
        output.writestr('10k-websites/BUNDLE-MANIFEST.json',json.dumps(manifest))
        if extra:output.writestr(extra,b'bad')

def locations(root):
    skills=root/'skills';skills.mkdir();backups=root/'backups';backups.mkdir()
    return skills/'10k-websites',backups

class InstallTests(unittest.TestCase):
    def test_oversized_archive_rejected_before_parse_or_target_mutation(self):
        with tempfile.TemporaryDirectory(dir=os.environ.get('CWE_TEST_TMP')) as tmp:
            root=Path(tmp);archive=root/'too-large.zip';bundle(archive);target,backups=locations(root)
            with patch.object(install_bundle,'MAX_PACKED_BYTES',200),\
                 patch.object(install_bundle,'payload',side_effect=AssertionError('Oversized input must not be parsed')):
                with self.assertRaisesRegex(ValueError,'Packed archive'):
                    install(archive,target,True,backup_root=backups)
            self.assertFalse(target.exists());self.assertEqual(list(backups.iterdir()),[])

    def test_archive_swap_after_hash_cannot_change_installed_approved_bytes(self):
        with tempfile.TemporaryDirectory(dir=os.environ.get('CWE_TEST_TMP')) as tmp:
            root=Path(tmp);archive=root/'approved.zip';replacement=root/'replacement.zip'
            bundle(archive);bundle(replacement,version=b'different-new\n')
            approved_sha=hashlib.sha256(archive.read_bytes()).hexdigest();target,backups=locations(root)
            parse=install_bundle.payload
            def swap_then_parse(approved_bytes):
                archive.write_bytes(replacement.read_bytes())
                return parse(approved_bytes)
            with patch.object(install_bundle,'payload',side_effect=swap_then_parse):
                result=install(archive,target,True,expected_sha256=approved_sha,backup_root=backups)
            self.assertEqual(result['archive_sha256'],approved_sha)
            self.assertEqual((target/'VERSION').read_bytes(),b'0.2.0\n')
            self.assertNotEqual(hashlib.sha256(archive.read_bytes()).hexdigest(),approved_sha)

    def test_preview_conflict_backup_and_actual_restore_preserve_user_bytes(self):
        with tempfile.TemporaryDirectory(dir=os.environ.get('CWE_TEST_TMP')) as tmp:
            root=Path(tmp);archive=root/'skill.zip';bundle(archive);target,backups=locations(root)
            self.assertEqual(install(archive,target)['status'],'PREVIEW_READY');self.assertFalse(target.exists())
            target.mkdir();(target/'my-note.txt').write_bytes(b'user edited original\r\n');old=inventory(target)
            preview=install(archive,target);self.assertEqual(preview['status'],'CONFLICT')
            with self.assertRaises(ValueError):install(archive,target,True,backup_root=backups)
            result=install(archive,target,True,identity(old),backup_root=backups);self.assertEqual(result['status'],'INSTALLED_VERIFIED')
            self.assertEqual(inventory(Path(result['backup'])),old)
            self.assertEqual(list(target.parent.iterdir()),[target])
            current=inventory(target);record=restore(result['backup'],target,identity(current))
            self.assertEqual(record['status'],'RESTORED_VERIFIED');self.assertEqual(inventory(target),old)
            self.assertEqual(inventory(Path(record['preserved_new_installation'])),current)

    def test_stale_conflict_hash_cannot_overwrite_new_user_edit(self):
        with tempfile.TemporaryDirectory(dir=os.environ.get('CWE_TEST_TMP')) as tmp:
            root=Path(tmp);archive=root/'skill.zip';bundle(archive);target,backups=locations(root);target.mkdir()
            digest=identity(inventory(target));(target/'new.txt').write_text('new user work')
            with self.assertRaises(ValueError):install(archive,target,True,digest,backup_root=backups)
            self.assertEqual((target/'new.txt').read_text(),'new user work')

    def test_failed_swap_rolls_back_original_directory(self):
        with tempfile.TemporaryDirectory(dir=os.environ.get('CWE_TEST_TMP')) as tmp:
            root=Path(tmp);archive=root/'skill.zip';bundle(archive);target,backups=locations(root);target.mkdir();(target/'old').write_bytes(b'keep')
            before=inventory(target);rename=Path.rename
            def fail_stage(source,destination):
                if source.name.startswith('.10k-websites-stage-'):raise OSError('injected filesystem swap failure')
                return rename(source,destination)
            with patch.object(Path,'rename',fail_stage):
                with self.assertRaises(OSError):install(archive,target,True,identity(before),backup_root=backups)
            self.assertEqual(inventory(target),before)
            self.assertEqual(list(target.parent.iterdir()),[target])

    def test_unsafe_zip_path_and_wrong_archive_identity_do_not_mutate(self):
        with tempfile.TemporaryDirectory(dir=os.environ.get('CWE_TEST_TMP')) as tmp:
            root=Path(tmp);archive=root/'bad.zip';bundle(archive,'10k-websites/../outside.txt');target=root/'10k-websites'
            with self.assertRaises(ValueError):install(archive,target,True)
            self.assertFalse(target.exists());self.assertFalse((root/'outside.txt').exists())
            good=root/'good.zip';bundle(good)
            with self.assertRaises(ValueError):install(good,target,True,expected_sha256='0'*64)
            self.assertFalse(target.exists())

    def test_apply_requires_external_staging_and_actual_discovery_scope(self):
        with tempfile.TemporaryDirectory(dir=os.environ.get('CWE_TEST_TMP')) as tmp:
            root=Path(tmp);archive=root/'skill.zip';bundle(archive);target,backups=locations(root)
            nested=target.parent/'backups';nested.mkdir()
            for kwargs in ({},{'backup_root':nested},{'backup_root':backups,'discovery_root':root},
                           {'backup_root':backups,'discovery_root':root/'unrelated'}):
                with self.subTest(kwargs=kwargs),self.assertRaises(ValueError):install(archive,target,True,**kwargs)
            self.assertFalse(target.exists())
            result=install(archive,target,True,backup_root=backups)
            self.assertEqual(result['status'],'INSTALLED_VERIFIED')
            self.assertEqual(list(target.parent.rglob('SKILL.md')),[target/'SKILL.md'])

    def test_mutated_backup_or_different_target_is_not_restored(self):
        with tempfile.TemporaryDirectory(dir=os.environ.get('CWE_TEST_TMP')) as tmp:
            root=Path(tmp);archive=root/'skill.zip';bundle(archive);target,backups=locations(root)
            target.mkdir();(target/'old').write_bytes(b'original')
            result=install(archive,target,True,identity(inventory(target)),backup_root=backups)
            current=inventory(target);backup=Path(result['backup']);(backup/'old').write_bytes(b'changed backup')
            with self.assertRaises(ValueError):restore(backup,target,identity(current))
            self.assertEqual(inventory(target),current)
            (backup/'old').write_bytes(b'original');receipt=Path(result['receipt'])
            record=json.loads(receipt.read_text());record['target']=str(root/'other'/'10k-websites');receipt.write_text(json.dumps(record))
            with self.assertRaises(ValueError):restore(backup,target,identity(current))
            self.assertEqual(inventory(target),current)

    def test_windows_alias_members_are_rejected_before_install(self):
        with tempfile.TemporaryDirectory(dir=os.environ.get('CWE_TEST_TMP')) as tmp:
            root=Path(tmp);target,backups=locations(root)
            for index,name in enumerate(('CON.txt','folder/NUL','VERSION.','VERSION ','bad?.txt')):
                archive=root/f'bad-{index}.zip';bundle(archive,'10k-websites/'+name)
                with self.subTest(name=name),self.assertRaises(ValueError):install(archive,target,True,backup_root=backups)
            self.assertFalse(target.exists())

if __name__=='__main__':unittest.main()

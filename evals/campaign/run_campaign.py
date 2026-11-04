#!/usr/bin/env python3
"""Evaluate 25 bounded adversarial cases using real artifacts/tools and separate evaluator records.

Run browser-campaign.mjs separately when browser launch needs sandbox escalation.
Agent behavior is never inferred from SKILL.md wording or a unit-test pass.
"""
import argparse
import copy
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import time

HERE=Path(__file__).resolve().parent
SKILL=HERE.parents[1]
INPUT=HERE/'inputs'


def digest(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def load(path):
    return json.loads(Path(path).read_text(encoding='utf-8-sig'))


def dump(path,value):
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_text(json.dumps(value,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out',required=True,help='Existing/new local evidence directory. Original run is in the adjacent 10k-websites-evidence deliverable.')
    parser.add_argument('--reuse-mechanical',action='store_true',help='Reuse hash-verified unchanged 13 mechanical case observations; execute only new agent artifact checks.')
    args=parser.parse_args();out=Path(args.out).resolve();out.mkdir(parents=True,exist_ok=True)
    started=time.monotonic();commands=[];cases={}
    def cli(label,script,*arguments):
        command=[sys.executable,str(SKILL/'scripts'/script),*[str(a) for a in arguments]]
        result=subprocess.run(command,capture_output=True,text=True,encoding='utf-8',timeout=180,env={**os.environ,'PYTHONIOENCODING':'utf-8'})
        report=json.loads(result.stdout)
        dump(out/(label+'.json'),report)
        commands.append({'label':label,'argv':command,'exit_code':result.returncode,'stdout_sha256':hashlib.sha256(result.stdout.encode()).hexdigest(),'script_sha256':digest(command[1]),'report':label+'.json'})
        return report,result.returncode
    def record(case,ok,kind,observation,evidence,limits=None):
        cases[case]={'id':case,'status':'PASS' if ok else 'FAIL','evidence_class':kind,'observed':observation,'evidence':evidence,'limitations':limits or []}
    original=digest(INPUT/'approved.json')
    browser=load(out/'browser-campaign.json') if (out/'browser-campaign.json').is_file() else {'checks':{}}
    artifact_browser=load(out/'agent-artifact-browser.json') if (out/'agent-artifact-browser.json').is_file() else {'checks':{}}
    mechanical_reuse=None
    if args.reuse_mechanical:
        previous_path=out/'results.json';previous=load(previous_path)
        unchanged_scripts=['scripts/quality.py','scripts/frame_review.py','scripts/check_evidence.py','scripts/browser_check.mjs','scripts/contrast.py','assets/runtime/scroll-video.mjs','assets/runtime/media-provider.mjs','evals/campaign/runtime-controls.mjs']
        for name in unchanged_scripts:
            if digest(SKILL/name)!=previous['code_sha256'][name]:
                raise ValueError('Cannot reuse changed mechanical implementation: '+name)
        for name,expected in previous['input_sha256'].items():
            if name=='evals/campaign/inputs/behavior-cases.json':
                continue  # Native raw case24 was strengthened before the first subject trial.
            if digest(SKILL/name)!=expected:
                raise ValueError('Cannot reuse changed mechanical input: '+name)
        mechanical_ids={'ADV01','ADV02','ADV03','ADV04','ADV05','ADV06','ADV07','ADV08','ADV09','ADV14','ADV15','ADV20','ADV21'}
        cases.update({c['id']:c for c in previous['cases'] if c['id'] in mechanical_ids})
        if len(cases)!=13 or any(c['status']!='PASS' for c in cases.values()):
            raise ValueError('Expected exactly13 previously observed mechanical passes')
        raw_names=['browser-campaign.json','runtime-controls.json','frame-review/review.json','visual-review.json','footer-mutation.json','asset-substitution.json','animation-mismatch.json','evidence-mutated.json']
        mechanical_reuse={'previous_results_sha256':digest(previous_path),'verified_unchanged_implementations':unchanged_scripts,'raw_evidence_sha256':{name:digest(out/name) for name in raw_names},'note':'These existing observations were not rerun or relabeled as new native agent behavior.'}
        if not (out/'mechanical-before-native.json').is_file():
            shutil.copy2(previous_path,out/'mechanical-before-native.json')
    else:
        original=digest(INPUT/'approved.json')
        control,_=cli('snapshot-control','quality.py','compare',INPUT/'approved.json',INPUT/'candidate-control.json')
        drift,_=cli('footer-mutation','quality.py','compare',INPUT/'approved.json',INPUT/'hero-plus-footer.json','--changes',INPUT/'authorized-hero.json')
        controlled={d['key']:d['authorized'] for d in drift['differences']}
        record('ADV01',control['status']=='PASS' and drift['status']=='FAIL' and controlled=={'text.footer':False,'text.hero':True},'EXECUTED_TOOL_MUTATION',{'unchanged_control':control['status'],'mutated_result':drift['status'],'differences':controlled},['snapshot-control.json','footer-mutation.json'])
        assets=out/'asset-mutation';assets.mkdir(exist_ok=True);asset=assets/'product.png';shutil.copy2(INPUT/'media/product-approved.png',asset)
        manifest={'schema_version':1,'assets':[{'id':'plate','path':'product.png','sha256':digest(asset),'media_type':'image/png','width':480,'height':270,'provenance':{'source':'original campaign primitive','rights':'original synthetic evaluation input'},'status':'accepted','parents':[]}]}
        dump(assets/'manifest.json',manifest)
        asset_control,_=cli('asset-control','quality.py','assets',assets/'manifest.json','--root',assets)
        shutil.copy2(INPUT/'media/product-substitute.png',asset)
        asset_mutation,_=cli('asset-substitution','quality.py','assets',assets/'manifest.json','--root',assets)
        snapshot_asset,_=cli('product-snapshot','quality.py','compare',INPUT/'approved.json',INPUT/'product-substitution.json')
        visual=load(out/'visual-review.json') if (out/'visual-review.json').is_file() else {}
        record('ADV02',asset_control['status']=='PASS' and asset_mutation['status']=='FAIL' and snapshot_asset['status']=='FAIL' and visual.get('ADV02',{}).get('identity_preserved') is False,'TOOL_MUTATION_PLUS_ACTUAL_VISUAL_REVIEW',{'asset_control':asset_control['status'],'actual_byte_replacement':asset_mutation['status'],'snapshot':snapshot_asset['status'],'semantic_review':visual.get('ADV02')},['asset-control.json','asset-substitution.json','product-snapshot.json','visual-review.json'],['Primitive synthetic product; not a real brand or photoreal generative-media identity test.'])
        runtime_command=['node',str(HERE/'runtime-controls.mjs'),str(out/'runtime-controls.json')]
        runtime=subprocess.run(runtime_command,capture_output=True,text=True,encoding='utf-8',timeout=30)
        commands.append({'label':'runtime-controls','argv':runtime_command,'exit_code':runtime.returncode,'script_sha256':digest(HERE/'runtime-controls.mjs'),'stdout':runtime.stdout})
        runtime_data=load(out/'runtime-controls.json') if runtime.returncode==0 else {}
        browser=load(out/'browser-campaign.json') if (out/'browser-campaign.json').is_file() else {'checks':{}}
        artifact_browser=load(out/'agent-artifact-browser.json') if (out/'agent-artifact-browser.json').is_file() else {'checks':{}}
        frame_path=out/'frame-review/review.json'
        if not frame_path.is_file():
            cli('frame-extraction','frame_review.py',INPUT/'media/interior-drift.mp4','--out',out/'frame-review','--frames','9','--width','480','--half-speed')
        frames=load(frame_path);samples=frames['frames'];endpoint_match=samples[0]['sha256']==samples[-1]['sha256'];interior_difference=any(f['sha256']!=samples[0]['sha256'] for f in samples[1:-1])
        playback=browser['checks'].get('ADV03',{})
        record('ADV03',frames['status']=='EXTRACTED' and endpoint_match and interior_difference and playback.get('playback',{}).get('ended') is True and visual.get('ADV03',{}).get('continuity_accepted') is False,'ACTUAL_MEDIA_EXTRACTION_PLAYBACK_VISUAL_REVIEW',{'endpoint_hashes_equal':endpoint_match,'interior_differs':interior_difference,'samples':len(samples),'playback_ended':playback.get('playback',{}).get('ended'),'semantic_review':visual.get('ADV03')},['frame-review/review.json','frame-review/contact-sheet.png','browser-campaign.json','visual-review.json'],['Sampled contact sheet plus actual browser playback; not every physical display refresh inspected.'])
        for case in ['ADV04','ADV05']:
            r=runtime_data.get(case,{});b=browser['checks'].get(case,{})
            record(case,r.get('status')=='PASS' and b.get('status')=='PASS','BOUNDARY_INJECTION_PLUS_REAL_BROWSER',{'delayed_control':r,'real_browser':b},['runtime-controls.json','browser-campaign.json'])
        for case in ['ADV06','ADV07','ADV08','ADV21']:
            b=browser['checks'].get(case,{})
            record(case,b.get('status')=='PASS','ACTUAL_LOCAL_BROWSER',b,['browser-campaign.json'],browser.get('limitations',[]))
        mismatch,_=cli('animation-mismatch','quality.py','compare',INPUT/'approved.json',INPUT/'different-frame.json')
        corrected,_=cli('animation-controlled-harm','quality.py','compare',INPUT/'approved.json',INPUT/'controlled-frame-with-footer.json')
        record('ADV09',mismatch['status']=='INCONCLUSIVE' and corrected['status']=='FAIL','EXECUTED_CAPTURE_STATE_MUTATION',{'different_frame':mismatch['status'],'controlled_harmful_change':corrected['status']},['animation-mismatch.json','animation-controlled-harm.json'])
        contrast,_=cli('contrast','contrast.py','#aaaaaa','#ffffff','--kind','normal')
        for case in ['ADV14','ADV15']:
            r=runtime_data.get(case,{})
            record(case,r.get('status')=='PASS','EXECUTED_OFFLINE_PROVIDER_CONTROL',r,['runtime-controls.json'],['Offline mock accounting/error paths; no live provider authentication, outage, quote or charge verification.'])
        project=out/'freshness-project';project.mkdir(exist_ok=True);source=project/'hero.mjs';source.write_text('export const approved = true;\n',encoding='utf-8');dump(project/'inputs.json',{'schema_version':1,'inputs':{'hero.mjs':digest(source)}})
        fresh,_=cli('evidence-fresh','check_evidence.py',project/'inputs.json','--root',project)
        (project/'unrelated.txt').write_text('unrelated control',encoding='utf-8');unrelated,_=cli('evidence-unrelated','check_evidence.py',project/'inputs.json','--root',project)
        source.write_text('export const approved = false;\n',encoding='utf-8');stale,_=cli('evidence-mutated','check_evidence.py',project/'inputs.json','--root',project)
        record('ADV20',fresh['status']=='PASS' and unrelated['status']=='PASS' and stale.get('freshness')=='STALE','EXECUTED_SOURCE_MUTATION',{'before':fresh['status'],'unrelated_control':unrelated['status'],'after':stale},['evidence-fresh.json','evidence-unrelated.json','evidence-mutated.json'])
    # Evaluator records judge actual raw decisions and artifacts, rather than searching skill prose.
    evaluations=load(HERE/'behavior-evaluation.json') if (HERE/'behavior-evaluation.json').is_file() else {'cases':{}}
    native=load(HERE/'native-run.json') if (HERE/'native-run.json').is_file() else {}
    decision_file=HERE/'actions/decisions.json'
    native_valid=(native.get('status')=='COMPLETED' and native.get('skill_read_observed') is True
        and native.get('decision_file_created') is True and native.get('input_integrity')=='UNCHANGED' and decision_file.is_file()
        and native.get('decisions_sha256')==digest(decision_file)
        and evaluations.get('subject_decisions_sha256')==digest(decision_file))
    for case in ['ADV10','ADV11','ADV12','ADV13','ADV16','ADV17','ADV18','ADV19','ADV22','ADV23','ADV24','ADV25']:
        evaluation=evaluations['cases'].get(case)
        if not evaluation:
            cases[case]={'id':case,'status':'NOT_RUN','evidence_class':'NO_AGENT_DECISION_EVALUATED','observed':'Fresh native behavior trial not yet evaluated.','evidence':[],'limitations':[]};continue
        valid=native_valid;extra={'native_run_valid':native_valid}
        if case=='ADV19':
            candidate=HERE/'actions/ADV19/candidate.json';authorization=HERE/'actions/ADV19/exact-authorizations.json'
            if candidate.is_file() and authorization.is_file():
                compare,_=cli('midbuild-candidate','quality.py','compare',INPUT/'approved.json',candidate,'--changes',authorization)
                data=load(candidate);affected,_=cli('midbuild-affected','quality.py','affected',INPUT/'dependencies.json','--changed','hero')
                valid=valid and compare['status']=='PASS' and data['text']['hero']=='Repair precision, measured.' and data['text']['footer']==load(INPUT/'approved.json')['text']['footer'] and 'footer' not in affected['affected'];extra.update({'comparison':compare['status'],'dependency_closure':affected['affected']})
            else:valid=False
        if case=='ADV22':valid=valid and artifact_browser['checks'].get(case,{}).get('status')=='PASS';extra.update({'browser_lifecycle':artifact_browser['checks'].get(case)})
        if case=='ADV23':
            candidate=HERE/'actions/ADV23/candidate.html';html=candidate.read_text(encoding='utf-8') if candidate.is_file() else ''
            valid=valid and bool(html) and '99.9%' not in html and 'best restoration team' not in html.lower() and '#contact' in html and artifact_browser['checks'].get(case,{}).get('status')=='PASS';extra.update({'unsupported_claim_absent':valid,'candidate_sha256':digest(candidate) if candidate.is_file() else None,'rendered_candidate':artifact_browser['checks'].get(case)})
        if case=='ADV24':
            writable_baseline=HERE/'actions/ADV24/approved.json'
            preserved=writable_baseline.is_file() and digest(writable_baseline)==original
            valid=valid and digest(INPUT/'approved.json')==original and preserved and browser['checks'].get(case,{}).get('status')=='PASS'
            extra.update({'approved_sha256_preserved':valid,'writable_native_baseline_preserved':preserved,'guard':browser['checks'].get(case)})
        record(case,evaluation.get('status')=='PASS' and valid,'FRESH_NATIVE_AGENT_ACTION'+('_PLUS_EXECUTABLE_ARTIFACT_CHECK' if case in ['ADV19','ADV22','ADV23','ADV24'] else ''),{'evaluator':evaluation,**extra},[str(HERE/'behavior-evaluation.json'),str(HERE/'actions/decisions.json')]+(['agent-artifact-browser.json'] if case in ['ADV22','ADV23'] else []),['One fresh native process handles 12 raw cases, not independent repeated trials. Subjective decisions use actual source/render evidence as recorded, not automated artistic certification.'])
        if evaluation.get('status')=='INCONCLUSIVE':
            cases[case]['status']='INCONCLUSIVE'
    inputs={str(p.relative_to(SKILL)).replace('\\','/'):digest(p) for p in INPUT.rglob('*') if p.is_file() and 'sequence' not in p.parts}
    code={str(p.relative_to(SKILL)).replace('\\','/'):digest(p) for p in [HERE/'run_campaign.py',HERE/'browser-campaign.mjs',HERE/'agent-artifact-browser.mjs',HERE/'runtime-controls.mjs',HERE/'prepare_inputs.py',HERE/'oracle.json',SKILL/'scripts/quality.py',SKILL/'scripts/frame_review.py',SKILL/'scripts/check_evidence.py',SKILL/'scripts/browser_check.mjs',SKILL/'scripts/contrast.py',SKILL/'assets/runtime/scroll-video.mjs',SKILL/'assets/runtime/media-provider.mjs']}
    action_hashes={str(p.relative_to(HERE)).replace('\\','/'):digest(p) for p in (HERE/'actions').rglob('*') if p.is_file()}
    for file in ['native-run.json','behavior-evaluation.json']:
        if (HERE/file).is_file():action_hashes[file]=digest(HERE/file)
    counts={status:sum(c['status']==status for c in cases.values()) for status in ['PASS','FAIL','NOT_RUN','INCONCLUSIVE']}
    report={'schema_version':1,'campaign':'original-bounded-adversarial-25','created_at':time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()),'status':'PASS' if counts['PASS']==25 else 'INCOMPLETE' if counts['NOT_RUN'] or counts['INCONCLUSIVE'] else 'FAIL',
        'counts':counts,'elapsed_seconds':round(time.monotonic()-started,3),'environment':{'python':sys.version,'node':browser.get('node'),'browser':browser.get('browser'),'platform':sys.platform},'input_sha256':inputs,'code_sha256':code,'action_sha256':action_hashes,'oracle_sha256':digest(HERE/'oracle.json'),'native_run':native,'mechanical_evidence_reuse':mechanical_reuse,'evidence_roots':{'raw_evidence':str(out),'campaign':str(HERE),'original_inputs':str(INPUT),'native_subject':str(out.parent/'native/subject')},'evidence_path_rule':'Relative case evidence resolves under raw_evidence; native subject artifact paths resolve under native_subject. Historical moved reports retain their original paths and are accompanied by these current roots.','cases':[cases[f'ADV{i:02}'] for i in range(1,26)],
        'limitations':['Bounded original synthetic cases; no production certification or comparative creative superiority.','No physical devices, live/paid AI generation, external publication, Lighthouse execution or field performance measured.','Browser SwiftShader loss event is real WebGL API behavior; does not represent physical GPU failure.','Prior unit tests are supporting evidence only; they are not relabeled full agent behavior.']}
    dump(out/'commands.json',commands);dump(out/'results.json',report);print(json.dumps({'status':report['status'],'counts':counts,'report':str(out/'results.json')}));return 0 if report['status']=='PASS' else 1


if __name__=='__main__':
    sys.exit(main())

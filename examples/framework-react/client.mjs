import React from 'react';
import {hydrateRoot} from 'react-dom/client';
import {App} from './app.mjs';
globalThis.__root=hydrateRoot(document.querySelector('#root'),React.createElement(React.StrictMode,null,React.createElement(App,{initialRoute:location.pathname==='/'?'/story':location.pathname})),{onRecoverableError:error=>{(globalThis.__hydrationErrors ||= []).push(String(error.message));}});

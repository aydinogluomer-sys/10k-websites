# React SSR / lifecycle reference

Run `npm ci`, `npm run build`, then `npm start` in this directory. Open <http://127.0.0.1:8768/story>. Dependencies are local to this example; the installed skill and runtime do not require React. No dependency is automatically installed by the skill.

The server renders semantic HTML; `hydrateRoot` enhances it. Development StrictMode exercises setup/cleanup/setup. Story → Details unmounts the scene; returning remounts one controller. The controller owns video seeks, presented-frame typography and its own listeners/callbacks. The form prepares a local summary and transmits nothing. The film remains the existing original technical fixture, not a product photography or creative benchmark result.

Sources: [React StrictMode](https://react.dev/reference/react/StrictMode), [effect cleanup](https://react.dev/reference/react/useEffect), [hydration](https://react.dev/reference/react-dom/client/hydrateRoot). Actual browser lifecycle checks and errors are recorded separately; source code alone does not certify hydration or device support.

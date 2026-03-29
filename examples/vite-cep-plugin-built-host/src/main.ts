import "virtual:cep-reload/client";
import "./style.css";

const hostSourcePath = "src/host/index.ts";
const hostScriptPath = "dist/host/index.jsx";
const inCepHost = Boolean(window.__adobe_cep__);
const csInterfaceAvailable = typeof window.CSInterface === "function";
const runtimeLabel = inCepHost ? "CEP host detected" : "Browser preview";
const runtimeTone = inCepHost ? "ok" : "warn";

document.querySelector<HTMLDivElement>("#app")!.innerHTML = `
  <main class="panel-shell">
    <section class="hero">
      <p class="eyebrow">Built Host Example</p>
      <h1>vite-plugin-cep-reload</h1>
      <p class="lede">
        CEP panel example where TypeScript host source is transformed into a stable
        ExtendScript <code>.jsx</code> bundle before the reload plugin watches it.
      </p>
      <div class="status-row">
        <span class="badge badge-${runtimeTone}">${runtimeLabel}</span>
        <span class="badge ${csInterfaceAvailable ? "badge-ok" : "badge-muted"}">
          ${csInterfaceAvailable ? "CSInterface available" : "CSInterface missing"}
        </span>
      </div>
    </section>

    <section class="grid">
      <article class="card">
        <h2>Panel app</h2>
        <p>
          This example still imports <code>virtual:cep-reload/client</code> directly because the panel loads a
          local <code>index.html</code> instead of a Vite-served HTML entry.
        </p>
      </article>

      <article class="card">
        <h2>Host build output</h2>
        <p>
          Edit <code>${hostSourcePath}</code>, let the watch step rebuild
          <code>${hostScriptPath}</code>, and the reload plugin will re-evaluate that generated bundle.
        </p>
      </article>

      <article class="card">
        <h2>Bootstrap</h2>
        <p>
          The generated host bundle defines <code>__cepReloadBootstrap()</code>, which runs after
          <code>$.evalFile(...)</code> and logs a reload count from shared global state.
        </p>
      </article>

    </section>

    <section class="card checklist">
      <h2>Test flow</h2>
      <ol>
        <li>Start both the panel dev server and the host watcher with <code>vp run dev</code>.</li>
        <li>Load the panel inside a CEP host.</li>
        <li>Edit <code>${hostSourcePath}</code>.</li>
        <li>Let the example rebuild <code>${hostScriptPath}</code>.</li>
        <li>Watch the CEP panel console for <code>[cep-reload]</code> messages and ExtendScript logs.</li>
      </ol>
    </section>
  </main>
`;

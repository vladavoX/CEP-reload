import "virtual:cep-reload/client";
import "./style.css";

const hostScriptPath = "host/index.jsx";
const inCepHost = Boolean(window.__adobe_cep__);
const csInterfaceAvailable = typeof window.CSInterface === "function";
const runtimeLabel = inCepHost ? "CEP host detected" : "Browser preview";
const runtimeTone = inCepHost ? "ok" : "warn";

document.querySelector<HTMLDivElement>("#app")!.innerHTML = `
  <main class="panel-shell">
    <section class="hero">
      <p class="eyebrow">Example Panel</p>
      <h1>vite-plugin-cep-reload</h1>
      <p class="lede">
        Minimal CEP panel scaffold for testing panel HMR and ExtendScript reloads.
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
          This CEP example imports <code>virtual:cep-reload/client</code> directly because the panel loads a
          local <code>index.html</code>, not a Vite-served HTML entry.
        </p>
      </article>

      <article class="card">
        <h2>Host script</h2>
        <p>
          The reload plugin watches <code>${hostScriptPath}</code> and will call
          <code>__cepReloadBootstrap()</code> after re-evaluating the file.
        </p>
      </article>

    </section>

    <section class="card checklist">
      <h2>Test flow</h2>
      <ol>
        <li>Start the panel with <code>vp dev</code>.</li>
        <li>Load the panel inside a CEP host.</li>
        <li>Change <code>${hostScriptPath}</code>.</li>
        <li>Watch the CEP panel console for <code>[cep-reload]</code> messages.</li>
      </ol>
    </section>
  </main>
`;

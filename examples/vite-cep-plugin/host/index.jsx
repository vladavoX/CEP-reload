if (!$.global.__VITE_CEP_PLUGIN_EXAMPLE__) {
  $.global.__VITE_CEP_PLUGIN_EXAMPLE__ = {
    reloadCount: 0,
  };
}

function __cepReloadBootstrap() {
  $.global.__VITE_CEP_PLUGIN_EXAMPLE__.reloadCount += 1;
  $.writeln(
    "[vite-plugin-cep-reload] bootstrap run #" +
      $.global.__VITE_CEP_PLUGIN_EXAMPLE__.reloadCount +
      " for " +
      app.name +
      " " +
      app.version,
  );
}

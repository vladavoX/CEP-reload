declare const $: {
  global: Record<string, unknown>;
  writeln(message: string): void;
};

declare const app: {
  name: string;
  version: string;
};

const GLOBAL_KEY = "__VITE_CEP_PLUGIN_BUILT_HOST_EXAMPLE__";
const BOOTSTRAP_KEY = "__cepReloadBootstrap";

type ExampleState = {
  reloadCount: number;
  registeredCommands: string[];
};

function getState(): ExampleState {
  const globalStore = $.global as Record<string, ExampleState | undefined>;
  const existingState = globalStore[GLOBAL_KEY];

  if (existingState) {
    return existingState;
  }

  const nextState: ExampleState = {
    reloadCount: 0,
    registeredCommands: [],
  };
  globalStore[GLOBAL_KEY] = nextState;
  return nextState;
}

function registerCommand(name: string) {
  const state = getState();

  if (state.registeredCommands.indexOf(name) === -1) {
    state.registeredCommands.push(name);
  }
}

function formatCommandList(commands: string[]) {
  return commands.length > 0 ? commands.join(", ") : "none";
}

function __cepReloadBootstrap() {
  const state = getState();
  state.reloadCount += 1;

  registerCommand("openTimelineTools");
  registerCommand("renderSelectedComp");

  $.writeln(
    `[vite-plugin-cep-reload built-host] bootstrap run #${state.reloadCount} for ${app.name} ${app.version}; commands: ${formatCommandList(state.registeredCommands)}`,
  );
}

$.global[BOOTSTRAP_KEY] = __cepReloadBootstrap;

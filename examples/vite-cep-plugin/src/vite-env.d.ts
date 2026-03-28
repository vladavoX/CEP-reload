interface Window {
  __adobe_cep__?: unknown;
  CSInterface?: new () => {
    evalScript(script: string, callback?: (result: string) => void): void;
  };
}

declare module "virtual:cep-reload/client";

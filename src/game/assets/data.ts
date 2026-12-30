import { WordDictionary } from '../core/dictionary';
import { ORIGINAL_DATA, originalAssetUrl } from './manifest';

export interface OriginalTextsGame {
  readonly Bonus: Record<string, string>;
  readonly Indicadores: Record<string, string>;
  readonly CuentaRegresiva: { readonly texto1: string; readonly texto2: string };
  readonly Loading: string;
  readonly Level: string;
  readonly Points: string;
  readonly Special: string;
  readonly HasPerdido: string;
}

export interface OriginalTextsMode {
  readonly tooltips: Record<string, string>;
  readonly menu_principal: { readonly botones: Record<string, string> };
  readonly pedidos: Record<string, string>;
  readonly juego: {
    readonly abortar: {
      readonly titulo: string;
      readonly boton_yes: string;
      readonly boton_no: string;
    };
  };
  readonly barra_de_control: Record<string, string>;
  readonly errores: Record<string, string>;
}

export interface OriginalTexts {
  readonly game: OriginalTextsGame;
  readonly mode: OriginalTextsMode;
}

async function fetchText(relativePath: string): Promise<string> {
  const response = await fetch(originalAssetUrl(relativePath));
  if (!response.ok) {
    throw new Error(`Failed to load original asset ${relativePath}: ${response.status}`);
  }
  return response.text();
}

async function fetchJson<T>(relativePath: string): Promise<T> {
  return JSON.parse(await fetchText(relativePath)) as T;
}

export async function loadOriginalTexts(): Promise<OriginalTexts> {
  const [game, mode] = await Promise.all([
    fetchJson<OriginalTextsGame>(ORIGINAL_DATA.textsGame),
    fetchJson<OriginalTextsMode>(ORIGINAL_DATA.textsMode),
  ]);
  return { game, mode };
}

export async function loadOriginalDictionary(): Promise<WordDictionary> {
  const text = await fetchText(ORIGINAL_DATA.dictionary);
  return WordDictionary.fromText(text);
}

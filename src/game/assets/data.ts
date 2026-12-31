import { WordDictionary } from '../core/dictionary';
import { ORIGINAL_DATA, originalAssetUrl } from './manifest';

export interface ClassicTextsGame {
  readonly bonus: Record<string, string>;
  readonly indicators: Record<string, string>;
  readonly countdown: { readonly line1: string; readonly line2: string };
  readonly loading: string;
  readonly level: string;
  readonly points: string;
  readonly special: string;
  readonly lost: string;
}

export interface ClassicTextsMode {
  readonly tooltips: Record<string, string>;
  readonly mainMenu: { readonly buttons: Record<string, string> };
  readonly requests: Record<string, string>;
  readonly game: {
    readonly quit: {
      readonly title: string;
      readonly yes: string;
      readonly no: string;
    };
  };
  readonly controlBar: Record<string, string>;
  readonly errors: Record<string, string>;
}

export interface ClassicTexts {
  readonly game: ClassicTextsGame;
  readonly mode: ClassicTextsMode;
}

async function fetchText(relativePath: string): Promise<string> {
  const response = await fetch(originalAssetUrl(relativePath));
  if (!response.ok) {
    throw new Error(`Failed to load classic asset ${relativePath}: ${response.status}`);
  }
  return response.text();
}

async function fetchJson<T>(relativePath: string): Promise<T> {
  return JSON.parse(await fetchText(relativePath)) as T;
}

export async function loadClassicTexts(): Promise<ClassicTexts> {
  const [game, mode] = await Promise.all([
    fetchJson<ClassicTextsGame>(ORIGINAL_DATA.textsGame),
    fetchJson<ClassicTextsMode>(ORIGINAL_DATA.textsMode),
  ]);
  return { game, mode };
}

export async function loadClassicDictionary(): Promise<WordDictionary> {
  const text = await fetchText(ORIGINAL_DATA.dictionary);
  return WordDictionary.fromText(text);
}

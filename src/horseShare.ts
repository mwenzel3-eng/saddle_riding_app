import {newHorse} from './data.ts';
import type {Horse} from './data';

export const horseShareMaxBytes = 8 * 1024 * 1024;
const format = 'saddle-school-horse-v1';
const fields = ['name', 'breed', 'birthYear', 'discipline', 'tack', 'notes', 'photo'] as const;

export function exportHorse(horse: Horse) {
  const profile = Object.fromEntries(fields.map(field => [field, horse[field]]));
  return JSON.stringify({format, horse: profile});
}

export function importHorse(value: unknown): Horse {
  const error = new Error('Choose a valid Saddle School horse profile file.');
  if (!value || typeof value !== 'object' || !('format' in value) || value.format !== format ||
      !('horse' in value) || !value.horse || typeof value.horse !== 'object') throw error;
  const profile = value.horse as Record<string, unknown>;
  const horse = newHorse();
  for (const field of fields) {
    const content = profile[field];
    if (typeof content !== 'string') throw error;
    horse[field] = content;
  }
  horse.name = horse.name.trim();
  if (!horse.name || horse.name.length > 80 ||
      (horse.birthYear && !/^\d{4}$/.test(horse.birthYear)) ||
      (horse.photo && !/^data:image\/(jpeg|png|webp);base64,[a-z0-9+/]+={0,2}$/i.test(horse.photo))) throw error;
  horse.relationship = 'Other';
  return horse;
}

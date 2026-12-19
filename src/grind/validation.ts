import { REGIONS } from '../../shared/types';
import { validProfile } from './model';

export const validators: Record<string, (value: unknown) => boolean> = Object.fromEntries(
  REGIONS.map(({ code }) => ['grind.' + code, validProfile]),
);

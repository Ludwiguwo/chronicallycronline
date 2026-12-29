/** Fold accents for lookup without losing non-Latin letters or Thai vowels.
 * @param {string} value */
export function localTerms(value) {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/ı/g, 'i')
}

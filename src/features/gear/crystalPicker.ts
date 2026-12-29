import { crystalById, type Crystal } from './crystals'
import rows from './catalog/crystalPicker.json'

// The picker combines several independent groups under Unlimited. Only the
// heading and order use this grouping. Slot limits use each crystal's family.
const display=new Map((rows as [number,string,string,number|null][]).map(([id,heading,description,share])=>[id,{heading,description,share}]))
export const crystalList=[...display.keys()].map(id=>crystalById.get(id)!)
export const crystalHeading=(crystal: Crystal)=>display.get(crystal.id)?.heading??crystal.group
export const crystalDescription=(id:number)=>display.get(id)?.description
export const crystalShare=(id:number)=>display.get(id)?.share

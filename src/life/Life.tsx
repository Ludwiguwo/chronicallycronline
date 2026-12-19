import type { ToolProps } from '../lib/tools';
import { Barter } from './Barter';
import { Energy } from './Energy';
import { Horses } from './Horses';
import { Workers } from './Workers';

export default function Life({ tool, region }: ToolProps) {
  switch (tool) {
    case 'workers': return <Workers region={region}/>;
    case 'horses': return <Horses region={region}/>;
    case 'barter': return <Barter region={region}/>;
    case 'energy': return <Energy region={region}/>;
  }
}

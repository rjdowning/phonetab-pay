import { registerAdapter, availableAdaptersFor } from './adapter.js';
import { injectedAdapter } from './injected.js';
import { bunyAdapter } from './buny.js';

registerAdapter(injectedAdapter);
registerAdapter(bunyAdapter); // stub: hidden until BUNY_ENABLED

export { availableAdaptersFor };

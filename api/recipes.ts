import { createRecipesHandler } from './_lib/handlers.js';
import { productionDeps } from './_lib/production.js';

export const POST = createRecipesHandler(productionDeps());

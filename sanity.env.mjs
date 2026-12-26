// Your Sanity project. The project ID is not a secret: it is fine to keep it in the code.
// SANITY_PROJECT_ID / SANITY_DATASET in the environment override these.
export const projectId = process.env.SANITY_PROJECT_ID || process.env.PUBLIC_SANITY_PROJECT_ID || 'e4nenwx6';
export const dataset = process.env.SANITY_DATASET || process.env.PUBLIC_SANITY_DATASET || 'production';
export const apiVersion = '2025-01-01';

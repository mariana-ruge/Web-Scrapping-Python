/**
 * GraphQL Resolvers & Lightweight Executor
 * Handles GraphQL Query and Mutation operations with typed variables.
 */

import { AGENT_BLUEPRINT, getRunHistory, runScrapingAgent } from '../agent/orchestrator.js';
import { typeDefs } from './schema.js';

export const resolvers = {
  Query: {
    agentBlueprint: () => AGENT_BLUEPRINT,
    runHistory: () => getRunHistory(),
    schemaSDL: () => typeDefs
  },
  Mutation: {
    runAgent: async ({ url, goal }) => {
      if (!url || typeof url !== 'string') {
        throw new Error('Argument "url" is required for mutation runAgent.');
      }
      return runScrapingAgent({ url, goal });
    }
  }
};

/**
 * Parses and executes a GraphQL request body `{ query, variables }`
 * returning a standard GraphQL response `{ data, errors? }`.
 */
export async function executeGraphQL({ query = '', variables = {} }) {
  const cleanQuery = query.trim();
  if (!cleanQuery) {
    return { errors: [{ message: 'GraphQL query string is required.' }] };
  }

  try {
    const isMutation = /^\s*mutation\b/i.test(cleanQuery);
    const data = {};

    if (isMutation) {
      if (/\brunAgent\b/.test(cleanQuery)) {
        // Support both GraphQL variables and inline string arguments
        const inlineUrl = cleanQuery.match(/url\s*:\s*"([^"]+)"/)?.[1];
        const inlineGoal = cleanQuery.match(/goal\s*:\s*"([^"]+)"/)?.[1];
        const url = variables.url ?? inlineUrl;
        const goal = variables.goal ?? inlineGoal;
        data.runAgent = await resolvers.Mutation.runAgent({ url, goal });
      } else {
        throw new Error('Unknown GraphQL mutation. Available: runAgent(url: String!, goal: String).');
      }
    } else {
      let matched = false;
      if (/\bagentBlueprint\b/.test(cleanQuery)) {
        data.agentBlueprint = resolvers.Query.agentBlueprint();
        matched = true;
      }
      if (/\brunHistory\b/.test(cleanQuery)) {
        data.runHistory = resolvers.Query.runHistory();
        matched = true;
      }
      if (/\bschemaSDL\b/.test(cleanQuery)) {
        data.schemaSDL = resolvers.Query.schemaSDL();
        matched = true;
      }
      if (!matched) {
        throw new Error('Unknown GraphQL query field. Available: agentBlueprint, runHistory, schemaSDL.');
      }
    }

    return { data };
  } catch (error) {
    return {
      data: null,
      errors: [{ message: error.message || 'Internal GraphQL execution error.' }]
    };
  }
}
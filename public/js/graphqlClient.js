/**
 * GraphQL Client
 * Communicates with the /graphql endpoint using standard GraphQL queries and mutations.
 */

const GRAPHQL_ENDPOINT = '/graphql';

export async function graphqlRequest(query, variables = {}) {
  const response = await fetch(GRAPHQL_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables })
  });

  const payload = await response.json();
  if (payload.errors && payload.errors.length > 0) {
    throw new Error(payload.errors[0].message);
  }
  return payload.data;
}

export const QUERIES = {
  GET_INITIAL_STATE: `
    query GetInitialState {
      agentBlueprint {
        id
        name
        description
        nodes { id label role icon x y description }
        edges { id from to label }
      }
      schemaSDL
      runHistory {
        id url goal startedAt totalDurationMs mode seoScore
      }
    }
  `,
  RUN_AGENT_MUTATION: `
    mutation RunScrapingAgent($url: String!, $goal: String) {
      runAgent(url: $url, goal: $goal) {
        id
        url
        goal
        startedAt
        totalDurationMs
        mode
        note
        seoScore
        internalLinks
        externalLinks
        goalReport {
          strategy
          focusTerms
          headline
          matches { type label detail }
        }
        scraped {
          title
          description
          statusCode
          wordCount
          readingTimeMin
          headings { level text }
          links { href text isExternal }
          images { src alt }
          keywords { word count }
        }
        steps {
          nodeId
          name
          status
          durationMs
          summary
        }
      }
    }
  `
};
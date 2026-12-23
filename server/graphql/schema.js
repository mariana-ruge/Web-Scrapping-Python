/**
 * GraphQL Schema Definition Language (SDL)
 * Defines the typed contract between the Frontend Studio and the Scraping Agent.
 */

export const typeDefs = `#graphql
  type AgentNode {
    id: ID!
    label: String!
    role: String!
    icon: String!
    x: Int!
    y: Int!
    description: String!
  }

  type AgentEdge {
    id: ID!
    from: ID!
    to: ID!
    label: String!
  }

  type AgentBlueprint {
    id: ID!
    name: String!
    description: String!
    nodes: [AgentNode!]!
    edges: [AgentEdge!]!
  }

  type Heading {
    level: String!
    text: String!
  }

  type LinkItem {
    href: String!
    text: String!
    isExternal: Boolean!
  }

  type ImageItem {
    src: String!
    alt: String!
  }

  type KeywordStat {
    word: String!
    count: Int!
  }

  type GoalMatch {
    type: String!
    label: String!
    detail: String!
  }

  type GoalReport {
    strategy: String!
    focusTerms: [String!]!
    headline: String!
    matches: [GoalMatch!]!
  }

  type ScrapedData {
    url: String!
    statusCode: Int!
    mode: String!
    note: String!
    title: String!
    description: String!
    language: String!
    wordCount: Int!
    readingTimeMin: Int!
    headings: [Heading!]!
    links: [LinkItem!]!
    images: [ImageItem!]!
    keywords: [KeywordStat!]!
  }

  type ExecutionStep {
    nodeId: ID!
    name: String!
    status: String!
    durationMs: Int!
    summary: String!
  }

  type AgentRun {
    id: ID!
    url: String!
    goal: String!
    startedAt: String!
    totalDurationMs: Int!
    mode: String!
    note: String!
    seoScore: Int!
    internalLinks: Int!
    externalLinks: Int!
    goalReport: GoalReport!
    scraped: ScrapedData!
    steps: [ExecutionStep!]!
  }

  type Query {
    agentBlueprint: AgentBlueprint!
    runHistory: [AgentRun!]!
    schemaSDL: String!
  }

  type Mutation {
    runAgent(url: String!, goal: String): AgentRun!
  }
`;
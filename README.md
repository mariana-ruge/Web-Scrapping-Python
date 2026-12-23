# Nexus — GraphQL Web Scraping Agent Studio

![Node.js](https://img.shields.io/badge/Node.js-%3E%3D18.0-339933?style=for-the-badge&logo=node.js&logoColor=white)
![GraphQL](https://img.shields.io/badge/GraphQL-API-E10098?style=for-the-badge&logo=graphql&logoColor=white)
![HTML5](https://img.shields.io/badge/HTML5-Semantic-E34F26?style=for-the-badge&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-Glassmorphism-1572B6?style=for-the-badge&logo=css3&logoColor=white)
![Zero Dependencies](https://img.shields.io/badge/Dependencies-Zero-06b6d4?style=for-the-badge)

![Nexus GraphQL Agent Studio](docs/screenshot.png)

**Nexus** es un agente autónomo de **Web Scraping** impulsado por **GraphQL**, con una interfaz visual moderna en **HTML5, CSS3 y JavaScript modular** que genera un **diagrama de flujo interactivo** en tiempo real para visualizar cada etapa del agente.

---

## Características Principales

- **Agente Multi-Etapa con GraphQL**: Expone un endpoint `/graphql` tipado (`agentBlueprint`, `runHistory`, `schemaSDL` y la mutación `runAgent`).
- **Motor de Web Scraping en Vivo**: Extrae `<title>`, meta descripciones, encabezados (`H1`–`H3`), enlaces internos/externos, imágenes, conteo de palabras, tiempo de lectura y palabras clave principales (con fallback automático de simulación si el sitio está inaccesible).
- **Diagrama de Flujo Interactivo**: Renderizado dinámico con SVG + HTML desde el blueprint de GraphQL, conexiones Bezier animadas, estados en vivo (`idle`, `running`, `completed`) e inspector de telemetría por nodo.
- **Zero External Dependencies**: Funciona de inmediato con Node.js 18+ sin necesidad de instalar librerías pesadas.

---

## Arquitectura del Flujo de Agentes

```mermaid
flowchart LR
    A[Trigger & Goal] -->|GraphQL Mutation| B[Planner Agent]
    B -->|Fetch Plan| C[Web Scraper]
    C -->|Raw DOM| D[Semantic Analyzer]
    C -->|Entities| E[GraphQL Synthesizer]
    D -->|Metrics| E
```

---

## Estructura de Carpetas

```text
.
├── package.json
├── README.md
├── .gitignore
├── server/
│   ├── index.js                 # Servidor HTTP + endpoint /graphql + archivos estáticos
│   ├── graphql/
│   │   ├── schema.js            # Definición del esquema GraphQL (SDL)
│   │   └── resolvers.js         # Resolvers y ejecutor de Queries/Mutations
│   └── agent/
│       ├── orchestrator.js      # Orquestador multi-etapa y blueprint del diagrama
│       └── scraper.js           # Motor de Web Scraping y análisis semántico
└── public/
    ├── index.html               # Estructura semántica HTML5
    ├── css/
    │   ├── variables.css        # Design tokens (tema oscuro, colores, tipografía)
    │   ├── styles.css           # Layout principal, KPIs, tabs y glassmorphism
    │   └── flowchart.css        # Lienzo interactivo del diagrama de flujo y nodos
    └── js/
        ├── graphqlClient.js     # Cliente GraphQL para queries y mutations
        ├── flowchart.js         # Motor visual del diagrama de flujo SVG/HTML
        └── app.js               # Controlador principal de la interfaz
```

---

## Inicio Rápido

1. Clona el repositorio:
   ```bash
   git clone https://github.com/tu-usuario/nexus-graphql-scraper-agent.git
   cd nexus-graphql-scraper-agent
   ```

2. Inicia el servidor:
   ```bash
   npm start
   ```

3. Abre en tu navegador:
   - **Studio UI**: `http://localhost:4000`
   - **GraphQL API**: `http://localhost:4000/graphql`

---

## Ejemplo de Mutation GraphQL

```graphql
mutation RunScrapingAgent($url: String!, $goal: String) {
  runAgent(url: $url, goal: $goal) {
    id
    seoScore
    totalDurationMs
    mode
    scraped {
      title
      wordCount
      headings { level text }
      keywords { word count }
    }
    steps {
      nodeId
      name
      durationMs
      summary
    }
  }
}
```

---

## Licencia

MIT
---

## Soporte de Web Scraping y Análisis de Datos en Python

El proyecto incluye una suite de apoyo en `python/` con **BeautifulSoup4**, **Scrapy** y **Pandas**:

```text
python/
├── requirements.txt      # beautifulsoup4, requests, scrapy, pandas
├── bs4_scraper.py        # Scraper con BeautifulSoup4 + exportación JSON/CSV
├── scrapy_spider.py      # Spider de Scrapy ejecutable con runspider
└── data_analysis.py      # Análisis de datos (SEO, enlaces, imágenes y métricas Pandas)
```

### Instalación y uso (Python)

```bash
pip install -r python/requirements.txt

# 1. Scraping con BeautifulSoup4
python python/bs4_scraper.py https://example.com

# 2. Scraping con Scrapy
scrapy runspider python/scrapy_spider.py -a url=https://example.com -O python/output/scrapy_data.json

# 3. Análisis de Datos sobre los resultados extraídos
python python/data_analysis.py python/output/bs4_data.json
```

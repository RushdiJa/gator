# gatorCLI

A small CLI tool for managing feeds, following them, scraping RSS content, and browsing recent posts.

## Requirements

- Node.js 18+
- PostgreSQL running locally or remotely
- npm

## Installation

1. Install dependencies:
   ```bash
   npm install
   ```

2. Create a PostgreSQL database and note the connection string.

3. Create a config file at your home directory:
   ```json
   ~/.gatorconfig.json
   ```

   Example:
   ```json
   {
     "db_url": "postgresql://postgres:postgres@localhost:5432/gator",
     "current_user_name": "guest"
   }
   ```

## Database setup

Generate and apply migrations:

```bash
npm run generate
npm run migrate
```

## Running the CLI

Start the CLI with:

```bash
npm start -- <command>
```

### Common commands

- Register a user:
  ```bash
  npm start -- register myname
  ```

- Login as a user:
  ```bash
  npm start -- login myname
  ```

- Add a feed:
  ```bash
  npm start -- addfeed "My Feed" https://example.com/feed.xml
  ```

- Follow a feed:
  ```bash
  npm start -- follow https://example.com/feed.xml
  ```

- List followed feeds:
  ```bash
  npm start -- following
  ```

- Start the aggregator:
  ```bash
  npm start -- agg 1m
  ```

- Browse recent posts:
  ```bash
  npm start -- browse 5
  ```

## Notes

- The aggregator runs continuously until you stop it with Ctrl+C.
- The scraper stores posts in the database and uses the feed fetch timestamps to decide what to scrape next.

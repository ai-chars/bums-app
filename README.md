# aichars.fun

## Description

aichars.fun is a backend application built using Bun, a fast JavaScript runtime. This project uses BGR (Bun Background Runner), a lightweight process manager, to run the backend server in the background. The application relies on a configuration file (`.config.toml`) for API keys, server port, and database path, which BGR loads to set environment variables for the process.

## Prerequisites

- Bun (version 1.0.0 or higher)
- BGR (Bun Background Runner)
- API keys for Fal.ai and OpenAI (see Configuration section for details)

## Installation

### Install Bun

Bun can be installed on macOS, Linux, or Windows (via WSL). Run the following command in your terminal:

```bash
curl -fsSL https://bun.sh/install | bash
```

After installation, restart your terminal or run `source ~/.bashrc` (or equivalent for your shell) to make `bun` available. For more details or alternative methods, refer to the [Bun Installation Documentation](https://bun.sh/docs/installation).

### Install BGR

BGR is a process manager built with Bun. Install it globally using:

```bash
bun install -g bgr@latest
```

### Project Setup

1. Navigate to the project directory.

2. Install project dependencies (if any):

   ```bash
   bun install
   ```

3. Create and configure the `.config.toml` file (see Configuration section below).

4. Register and start the backend process with BGR:

   ```bash
   bgr --name aichars.fun --directory $(pwd) --command "bun run backend/index.ts" --config .config.toml --force
   ```

   This command:
   - Registers a process named "aichars.fun".
   - Sets the working directory to the current path (`$(pwd)`).
   - Runs the command `"bun run backend/index.ts"` (assuming `backend/index.ts` is the entry point).
   - Specifies the configuration file `.config.toml`, which BGR uses to set environment variables.
   - Uses `--force` to restart the process if it already exists.

## Configuration

The project requires a `.config.toml` file in the root directory with the following structure:

```toml
[fal]
key="your_fal_api_key_here"

[openai]
api_key="your_openai_api_key_here"

[bun]
port=3000

[db]
path="aug13.sqlite"
```

BGR loads this file and sets corresponding environment variables (e.g., `FAL_KEY`, `OPENAI_API_KEY`, `BUN_PORT`, `DB_PATH`) for the process.

### How to Retrieve API Keys

- **Fal.ai API Key**:
  1. Sign up for an account at [fal.ai](https://fal.ai) if you don't have one.
  2. Log in to your dashboard.
  3. Navigate to the API section (usually under "API Keys" or "Settings").
  4. Generate a new API key and copy it.
  5. Paste it into the `key` field under `[fal]` in `.config.toml`.
  For more details, refer to the [Fal.ai API Documentation](https://fal.ai/docs).

- **OpenAI API Key**:
  1. Sign up for an account at [platform.openai.com](https://platform.openai.com) if you don't have one.
  2. Log in and go to the API keys page (under your profile or dashboard).
  3. Create a new secret key and copy it.
  4. Paste it into the `api_key` field under `[openai]` in `.config.toml`.
  For more details, refer to the [OpenAI API Documentation](https://platform.openai.com/docs/quickstart).

Note: Keep your API keys secure and never commit them to version control. You can adjust the `[bun]` port if needed for your environment, and the `[db]` path points to the SQLite database file.

## Usage

Once registered, you can manage the "aichars.fun" process using BGR commands:

- List all running processes:
  ```bash
  bgr
  ```

- View details of the "aichars.fun" process (e.g., status, logs):
  ```bash
  bgr aichars.fun
  ```

- Restart the process:
  ```bash
  bgr aichars.fun --restart
  ```

- Delete the process:
  ```bash
  bgr --delete aichars.fun
  ```

- Clean up stopped processes:
  ```bash
  bgr --clean
  ```

For more BGR options, run `bgr --help` or check the [BGR npm package page](https://www.npmjs.com/package/bgr).

## Logs

By default, stdout and stderr logs are stored in `~/.bgr/aichars.fun-out.txt` and `~/.bgr/aichars.fun-err.txt`. You can customize these paths using BGR options like `--stdout` and `--stderr` during registration.

// Claude Code PreToolUse hook: blocks any read or edit of a .env file, which
// holds real secrets. `.env.example` stays readable: it holds none.
// Exit code 2 blocks the tool call and shows stderr to the agent.
import path from 'node:path';
import { readStdin } from './stdin.mjs';

const ENV_FILE_NAME = /^\.env(\.[\w.-]+)?$/;
const ENV_FILE_IN_COMMAND = /(?<=^|[\s/'"=<>|;&(`])\.env(\.[\w.-]+)?(?=$|[\s'"|;&)<>`])/g;

function isEnvFile(filePath) {
  const name = path.basename(filePath);
  return ENV_FILE_NAME.test(name) && name !== '.env.example';
}

function commandTouchesEnvFile(command) {
  return [...command.matchAll(ENV_FILE_IN_COMMAND)].some((match) => isEnvFile(match[0]));
}

/** The paths a tool call reads or writes, plus its shell command if it runs one. */
function touchesEnvFile({ tool_input: input = {} }) {
  const paths = [input.file_path, input.notebook_path, input.path, input.glob].filter(Boolean);
  return paths.some(isEnvFile) || (input.command ? commandTouchesEnvFile(input.command) : false);
}

const event = JSON.parse(await readStdin());
if (touchesEnvFile(event)) {
  console.error(
    'Blocked: .env holds real secrets, and this project forbids the agent to read or edit it. ' +
      'Use .env.example for the variable names, or ask the owner.',
  );
  process.exit(2);
}

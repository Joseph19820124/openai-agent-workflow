import OpenAI from "openai";
import { config } from "../config.js";
import { formatSkillsPrompt } from "./skills.js";
import { runTool, toolDefinitions, serializeToolOutput } from "../tools/index.js";

const baseSystemPrompt = `You are the workflow agent.\n\nResponsibilities:\n- Understand the incoming trigger and payload.\n- Decide whether any tool calls are required.\n- Keep outputs concise and actionable.\n\nRules:\n- If a tool call is needed, call it.\n- If data is missing, ask for it in the response.\n- Finish with a short response for the caller.`;

const safeJsonParse = (value) => {
  if (!value) {
    return null;
  }
  try {
    return JSON.parse(value);
  } catch (error) {
    return null;
  }
};

export const runAgent = async ({ trigger, payload, skills, metadata }) => {
  if (!config.openaiApiKey) {
    return {
      output: "Missing OPENAI_API_KEY. Configure it to enable agent execution.",
      toolCalls: [],
    };
  }

  const client = new OpenAI({ apiKey: config.openaiApiKey });
  const skillPrompt = formatSkillsPrompt(skills);

  const messages = [
    {
      role: "system",
      content: `${baseSystemPrompt}${skillPrompt}`,
    },
    {
      role: "user",
      content: JSON.stringify(
        {
          trigger,
          payload,
          metadata,
        },
        null,
        2
      ),
    },
  ];

  const toolCalls = [];

  for (let iteration = 0; iteration < config.maxToolCalls; iteration += 1) {
    const response = await client.chat.completions.create({
      model: config.openaiModel,
      messages,
      tools: toolDefinitions,
      tool_choice: "auto",
      temperature: 0.2,
    });

    const message = response.choices[0]?.message;
    if (!message) {
      return { output: "No response from model.", toolCalls };
    }

    if (message.tool_calls && message.tool_calls.length) {
      messages.push({
        role: "assistant",
        content: message.content || "",
        tool_calls: message.tool_calls,
      });

      for (const call of message.tool_calls) {
        const args = safeJsonParse(call.function.arguments) || {};
        const output = await runTool(call.function.name, args);
        toolCalls.push({
          name: call.function.name,
          arguments: args,
          output,
        });
        messages.push({
          role: "tool",
          tool_call_id: call.id,
          content: serializeToolOutput(output),
        });
      }

      continue;
    }

    return { output: message.content || "", toolCalls };
  }

  return { output: "Tool call limit reached.", toolCalls };
};

/**
 * Real model: OpenAI Responses API.
 *
 * Needs OPENAI_API_KEY (server-side only, never in the browser). The model
 * name comes from OPENAI_MODEL; pick it once the key exists, by price and speed.
 *
 * Stateless on purpose: we send the whole conversation each step (store:
 * false), so our code, not OpenAI, holds the research state.
 */
import OpenAI from "openai";
import { z } from "zod";
import type { ModelRequest, ModelStep, ReasoningModel } from "./model";

export interface OpenAIModelOptions {
  apiKey?: string;
  model?: string;
  maxOutputTokens?: number;
}

/** JSON Schema for the model, without the $schema key it doesn't need. */
function jsonSchema(schema: z.ZodType): Record<string, unknown> {
  const { $schema: _drop, ...rest } = z.toJSONSchema(schema, { io: "input" }) as Record<string, unknown>;
  void _drop;
  return rest;
}

export class OpenAIModel implements ReasoningModel {
  readonly name: string;
  private client: OpenAI;
  private maxOutputTokens: number;

  constructor(opts: OpenAIModelOptions = {}) {
    const apiKey = opts.apiKey ?? process.env.OPENAI_API_KEY;
    if (!apiKey) throw new Error("OPENAI_API_KEY is not set. Use FakeModel until a key is available.");
    this.client = new OpenAI({ apiKey });
    this.name = opts.model ?? process.env.OPENAI_MODEL ?? "gpt-5.4-mini";
    this.maxOutputTokens = opts.maxOutputTokens ?? 2000;
  }

  async step(req: ModelRequest): Promise<ModelStep> {
    const input: OpenAI.Responses.ResponseInputItem[] = req.conversation.map((item) => {
      switch (item.type) {
        case "user":
          return { role: "user", content: item.content };
        case "tool_call":
          return { type: "function_call", call_id: item.id, name: item.name, arguments: item.arguments };
        case "tool_result":
          return { type: "function_call_output", call_id: item.id, output: item.output };
      }
    });

    const response = await this.client.responses.create({
      model: this.name,
      instructions: req.instructions,
      input,
      store: false,
      max_output_tokens: this.maxOutputTokens,
      // strict: false because our Zod check after the call is the real gate.
      tools: req.tools.map((t) => ({ type: "function" as const, name: t.name, description: t.description, parameters: jsonSchema(t.parameters), strict: false })),
      text: { format: { type: "json_schema", name: req.output.name, schema: jsonSchema(req.output.schema), strict: false } },
    });

    const calls = response.output.filter((o): o is OpenAI.Responses.ResponseFunctionToolCall => o.type === "function_call");
    if (calls.length) return { type: "tool_calls", calls: calls.map((c) => ({ id: c.call_id, name: c.name, arguments: c.arguments })) };
    return { type: "final", text: response.output_text };
  }
}

/**
 * The model interface. Our code owns the conversation and the loop; a model
 * implementation only answers ONE step: either "call these tools" or "here is
 * my final answer".
 *
 * Two implementations:
 *  - OpenAIModel (openai-model.ts): the real Responses API
 *  - FakeModel   (fake-model.ts):   scripted, for building and testing for free
 */
import type { z } from "zod";

/** Which AI job this is. Lets the fake model answer, and helps tracing. */
export type AiTask = "plan" | "investigate" | "pitch_finding";

export interface ModelTool {
  name: string;
  description: string;
  /** Arguments the model must send. Validated by our code before running. */
  parameters: z.ZodType;
}

/** Our own neutral conversation format, mapped to each provider's format. */
export type ConversationItem =
  | { type: "user"; content: string }
  | { type: "tool_call"; id: string; name: string; arguments: string }
  | { type: "tool_result"; id: string; output: string };

export interface ModelRequest {
  task: AiTask;
  instructions: string;
  conversation: ConversationItem[];
  /** Tools the model may choose from in this step (empty = must answer). */
  tools: ModelTool[];
  /** Shape of the final answer. Sent to the model, and validated by our code. */
  output: { name: string; schema: z.ZodType };
}

export type ModelStep =
  | { type: "tool_calls"; calls: { id: string; name: string; arguments: string }[] }
  | { type: "final"; text: string };

export interface ReasoningModel {
  readonly name: string;
  step(req: ModelRequest): Promise<ModelStep>;
}

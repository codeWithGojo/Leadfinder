/**
 * The reasoning and execution loop.
 *
 *   model picks tools → our code validates and runs them → results go back →
 *   ... → model gives a final answer → our code validates it.
 *
 * Bounded by maxSteps, so it always ends. Bad tool arguments and unknown
 * tools are reported back to the model as errors instead of crashing. A final
 * answer that fails its schema gets one chance to be fixed.
 */
import { z } from "zod";
import type { AiTask, ConversationItem, ModelTool, ReasoningModel } from "./model";

export interface LoopTool<A = unknown> extends ModelTool {
  run(args: A): Promise<unknown>;
}

export interface LoopOptions<T> {
  task: AiTask;
  instructions: string;
  input: string;
  tools?: LoopTool[];
  output: { name: string; schema: z.ZodType<T> };
  /** Max model calls, tool rounds plus the final answer. */
  maxSteps?: number;
  onStep?: (e: { step: number; kind: "tool" | "final" | "error"; detail: string }) => void;
}

export type LoopResult<T> =
  | { ok: true; data: T; steps: number; toolCalls: number }
  | { ok: false; error: string; steps: number; toolCalls: number };

export async function runModelLoop<T>(model: ReasoningModel, o: LoopOptions<T>): Promise<LoopResult<T>> {
  const tools = o.tools ?? [];
  const byName = new Map(tools.map((t) => [t.name, t]));
  const maxSteps = o.maxSteps ?? 6;
  const conversation: ConversationItem[] = [{ type: "user", content: o.input }];
  let toolCalls = 0;
  let fixAttempted = false;

  for (let step = 1; step <= maxSteps; step++) {
    // On the last step, take the tools away so the model has to answer.
    const offer = step === maxSteps ? [] : tools;
    let reply;
    try {
      reply = await model.step({ task: o.task, instructions: o.instructions, conversation, tools: offer, output: o.output });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      o.onStep?.({ step, kind: "error", detail: msg });
      return { ok: false, error: `Model call failed: ${msg}`, steps: step, toolCalls };
    }

    if (reply.type === "tool_calls") {
      for (const call of reply.calls) {
        conversation.push({ type: "tool_call", ...call });
        const tool = byName.get(call.name);
        let output: unknown;
        if (!tool || !offer.includes(tool)) output = { error: `Tool "${call.name}" is not available.` };
        else {
          let args: unknown;
          try {
            args = JSON.parse(call.arguments || "{}");
          } catch {
            args = undefined;
          }
          const parsed = tool.parameters.safeParse(args);
          if (!parsed.success) output = { error: `Invalid arguments: ${z.prettifyError(parsed.error)}` };
          else {
            toolCalls++;
            try {
              output = await tool.run(parsed.data);
            } catch (err) {
              output = { error: err instanceof Error ? err.message : String(err) };
            }
          }
        }
        o.onStep?.({ step, kind: "tool", detail: `${call.name}(${call.arguments})` });
        conversation.push({ type: "tool_result", id: call.id, output: JSON.stringify(output) });
      }
      continue;
    }

    // Final answer: must be JSON matching the schema.
    let json: unknown;
    try {
      json = JSON.parse(stripFences(reply.text));
    } catch {
      json = undefined;
    }
    const parsed = o.output.schema.safeParse(json);
    if (parsed.success) {
      o.onStep?.({ step, kind: "final", detail: reply.text.slice(0, 200) });
      return { ok: true, data: parsed.data, steps: step, toolCalls };
    }
    const why = json === undefined ? "not valid JSON" : z.prettifyError(parsed.error);
    o.onStep?.({ step, kind: "error", detail: `Bad final answer: ${why}` });
    if (fixAttempted || step === maxSteps) return { ok: false, error: `Model answer failed validation: ${why}`, steps: step, toolCalls };
    fixAttempted = true;
    conversation.push({ type: "user", content: `Your answer was rejected (${why}). Reply again with only JSON matching ${o.output.name}.` });
  }
  return { ok: false, error: "Step limit reached without an answer", steps: maxSteps, toolCalls };
}

const stripFences = (s: string) => s.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");

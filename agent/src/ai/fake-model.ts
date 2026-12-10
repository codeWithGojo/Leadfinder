/**
 * Fake model: behaves like a sensible model for each AI task, for free.
 * It calls tools and answers in the same shapes as the real one, so the whole
 * loop (tool choice, validation, fallbacks) is exercised without a key.
 */
import type { ModelRequest, ModelStep, ReasoningModel } from "./model";

let callSeq = 0;
const id = () => `call_${++callSeq}`;

export class FakeModel implements ReasoningModel {
  readonly name = "fake-model";
  calls = 0;

  async step(req: ModelRequest): Promise<ModelStep> {
    this.calls++;
    const first = req.conversation.find((c) => c.type === "user");
    const input = first?.type === "user" ? JSON.parse(first.content) : {};
    switch (req.task) {
      case "plan":
        return this.plan(input);
      case "investigate":
        return this.investigate(req, input);
      case "pitch_finding":
        return this.finding(input);
    }
  }

  private plan(input: { objective: string }): ModelStep {
    const o = input.objective.toLowerCase();
    const emphasis = /no website|without (a )?website|don.t have a (web)?site/.test(o) ? "no_website" : /redesign|improve|slow|outdated|bad website/.test(o) ? "needs_improvement" : "any";
    return {
      type: "final",
      text: JSON.stringify({
        emphasis,
        qualifyThreshold: emphasis === "any" ? 50 : 45,
        interpretation: emphasis === "no_website" ? "Businesses with no website at all." : emphasis === "needs_improvement" ? "Businesses whose website needs work." : "Any business with a weak online presence.",
      }),
    };
  }

  private investigate(req: ModelRequest, input: { business: { name: string; city: string; phone: string | null }; alternativeDomains: string[] }): ModelStep {
    const results = req.conversation.filter((c) => c.type === "tool_result").map((c) => (c.type === "tool_result" ? JSON.parse(c.output) : null));
    const asked = req.conversation.filter((c) => c.type === "tool_call").length;
    const can = (name: string) => req.tools.some((t) => t.name === name);

    if (asked === 0 && req.tools.length) {
      const calls = input.alternativeDomains.slice(0, 2).map((d) => ({ id: id(), name: "check_website", arguments: JSON.stringify({ url: `https://${d}` }) }));
      if (can("search_web")) calls.push({ id: id(), name: "search_web", arguments: JSON.stringify({ query: `${input.business.name} ${input.business.city} ${input.business.phone ?? ""}`.trim() }) });
      if (calls.length) return { type: "tool_calls", calls };
    }
    // Check a domain the search surfaced, once.
    const found = results.flatMap((r) => (r && Array.isArray(r.possibleOfficialDomains) ? r.possibleOfficialDomains : [])) as string[];
    const checked = new Set(results.filter((r) => r && typeof r.url === "string").map((r) => new URL(r.url).hostname.replace(/^www\./, "")));
    const next = found.find((d) => !checked.has(d));
    if (next && can("check_website") && asked < 4) return { type: "tool_calls", calls: [{ id: id(), name: "check_website", arguments: JSON.stringify({ url: `https://${next}` }) }] };

    const working = results.find((r) => r && r.reachable === true && r.parked === false && r.belongsToBusiness !== "no");
    if (working) return { type: "final", text: JSON.stringify({ verdict: "has_website", url: working.finalUrl ?? working.url, reasoning: `${working.url} loads and matches the business.` }) };
    if (results.length) return { type: "final", text: JSON.stringify({ verdict: "still_unclear", url: null, reasoning: "The listed or suggested sites don't load, so the business may have a broken site." }) };
    return { type: "final", text: JSON.stringify({ verdict: "still_unclear", url: null, reasoning: "Nothing new to check." }) };
  }

  private finding(input: { facts: { id: number; text: string }[] }): ModelStep {
    const f = input.facts;
    const pick = (re: RegExp) => f.find((x) => re.test(x.text));
    const none = pick(/^No website/);
    const score = pick(/audit score/);
    const weak = pick(/scored/);
    const rating = pick(/Google rating/);
    const name = f[0].text.split(" is a ")[0];
    let finding: string;
    let ids: number[];
    if (none) {
      finding = `I searched for ${name} online and couldn't find a website, even after checking ${none.text.match(/\d+/)?.[0]} different sources.`;
      ids = [f[0].id, none.id];
    } else if (score && weak) {
      finding = `I ran a quick check on your website: it scored ${score.text.match(/\d+/)?.[0]}/100, and ${weak.text.split(" scored ")[0].toLowerCase()} was the weakest area.`;
      ids = [score.id, weak.id];
    } else {
      finding = `I was looking at how ${name} shows up online.`;
      ids = [f[0].id];
    }
    if (rating) {
      const m = rating.text.match(/rating ([\d.]+) from (\d+)/);
      if (m) {
        finding += ` With ${m[2]} reviews at ${m[1]} stars, people clearly like you.`;
        ids.push(rating.id);
      }
    }
    return { type: "final", text: JSON.stringify({ finding, factIds: ids }) };
  }
}

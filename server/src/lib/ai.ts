import OpenAI from "openai";
import dotenv from "dotenv";
import type { TrainingPlan, UserProfile } from "../../types/index.js";

dotenv.config();

export async function generateTrainingPlan(
  profile: UserProfile | Record<string, any>,
): Promise<Omit<TrainingPlan, "id" | "userId" | "version" | "createdAt">> {

  //Normalize profile data
  const normalizedProfile: UserProfile = {
    goal: profile.goal || "bulk",
    experience: profile.experience || "intermediate",
    days_per_week: profile.days_per_week || 4,
    session_length: profile.session_length || 60,
    equipment: profile.equipment || "full_gym",
    injuries: profile.injuries || null,
    preferred_split: profile.preferred_split || "upper_lower",
  };

  const apiKey = process.env.OPEN_ROUTER_KEY;
  const defaultModelSlug = "meta-llama/llama-3.1-70b-instruct";
  const modelSlug = process.env.OPEN_ROUTER_MODEL || defaultModelSlug;

  if (!apiKey) {
    throw new Error("OPEN_ROUTER_KEY is not set in environment variables");
  }

  const openai = new OpenAI({
    apiKey,
    baseURL: "https://openrouter.ai/api/v1",
    defaultHeaders: {
      "HTTP-Referer": process.env.BASE_URL || "http://localhost:3001",
      "X-Title": "GymAI Plan Generator",
    },
  });

  // Build the prompt
  const prompt = buildPrompt(normalizedProfile);

  const triedModels = new Set<string>();
  async function requestPlan(model: string) {
    triedModels.add(model);
    return openai.chat.completions.create({
      model,
      messages: [
        {
          role: "system",
          content: "You are an expert fitness trainer and program designer. Return ONLY a valid JSON object. Do not include markdown, code fences, reasoning, or any text outside the JSON.",
        },
        {
          role: "user",
          content: prompt,
        },
      ],
      temperature: 0.7,
      max_tokens: 2000,
      response_format: {type: "json_object"},
    });
  }

  try {
    let completion;

    try {
      completion = await requestPlan(modelSlug);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const recommendedMatch = message.match(/use this slug instead:\s*([^\s]+)/i);
      const fallbackModel = modelSlug.endsWith(":free") ? modelSlug.replace(/:free$/, "") : undefined;
      const alternateModel = recommendedMatch?.[1] || fallbackModel;

      if (alternateModel && !triedModels.has(alternateModel)) {
        console.warn(`[AI] Retrying with alternate model slug: ${alternateModel}`);
        completion = await requestPlan(alternateModel);
      } else {
        throw error;
      }
    }

    const content = completion.choices[0].message.content;

    if (!content || typeof content !== "string") {
      console.error(
        "[AI] Invalid response content:",
        JSON.stringify(completion, null, 2),
      );
      throw new Error("No valid content in AI response");
    }

    // Strip markdown code fences if present (defensive parsing)
    const cleanedContent = content
      .replace(/^```(?:json)?\n?/, "")
      .replace(/\n?```$/, "")
      .trim();

    let planData;
    try {
      planData = JSON.parse(cleanedContent);
    } catch (parseError) {
      console.error(
        "[AI] JSON parse failed. Raw content (first 300 chars):",
        cleanedContent.substring(0, 300),
      );
      throw new Error(
        `Failed to parse AI response as JSON: ${parseError instanceof Error ? parseError.message : String(parseError)}`,
      );
    }

    //Validate the response has expected shape
    if (!planData.overview || !planData.weeklySchedule) {
      console.error(
        "[AI] Response missing expected fields. Got:",
        JSON.stringify(planData, null, 2),
      );
      throw new Error("AI response missing required fields (overview, weeklySchedule)");
    }

    return formatPlanResponse(planData, normalizedProfile);

  } catch (error) {
    console.error("[AI] Error generating training plan:", error);
    throw error;
  }
}

function formatPlanResponse(
  aiResponse: any,
  profile: UserProfile,
): Omit<TrainingPlan, "id" | "userId" | "version" | "createdAt"> {
  const plan: Omit<TrainingPlan, "id" | "userId" | "version" | "createdAt"> = {
    overview: {
      // Use AI values directly; if missing, throw rather than silently default
      goal: aiResponse.overview?.goal,
      frequency: aiResponse.overview?.frequency,
      split: aiResponse.overview?.split,
      notes: aiResponse.overview?.notes,
    },
    weeklySchedule: (aiResponse.weeklySchedule || []).map((day: any, idx: number) => {
      if (!day.exercises || day.exercises.length === 0) {
        throw new Error(`Workout day ${idx + 1} has no exercises`);
      }
      return {
        day: day.day || `Day ${idx + 1}`,
        focus: day.focus || "General",
        exercises: day.exercises.map((ex: any, exIdx: number) => {
          if (!ex.name) {
            throw new Error(`Exercise ${exIdx + 1} on day ${idx + 1} missing name`);
          }
          return {
            name: ex.name,
            sets: ex.sets || 3,
            reps: ex.reps || "8-12",
            rest: ex.rest || "60-90 sec",
            rpe: ex.rpe || 7,
            notes: ex.notes,
            alternatives: ex.alternatives || [],
          };
        }),
      };
    }),
    progression: aiResponse.progression || "Increase weight progressively as you adapt to the program.",
  };

  // Ensure we have data from the AI
  if (!plan.overview.goal || !plan.overview.frequency) {
    throw new Error("AI-generated plan is incomplete");
  }

  return plan;
}

function buildPrompt(profile: UserProfile): string {
  const goalMap: Record<string, string> = {
    bulk: "build muscle and gain size",
    cut: "lose fat and maintain muscle",
    recomp: "simultaneously lose fat and build muscle",
    strength: "build maximum strength",
    endurance: "improve cardiovascular endurance and stamina",
  };

  const experienceMap: Record<string, string> = {
    beginner: "beginner (0-1 years of training experience)",
    intermediate: "intermediate (1-3 years of training experience)",
    advanced: "advanced (3+ years of training experience)",
  };

  const equipmentMap: Record<string, string> = {
    full_gym: "full gym access with all equipment",
    home: "home gym with limited equipment",
    dumbbells: "only dumbbells available",
  };

  const splitMap: Record<string, string> = {
    full_body: "full body workouts",
    upper_lower: "upper/lower split",
    ppl: "push/pull/legs split",
    custom: "best split for their goals",
  };

  return `Create a personalized ${profile.days_per_week}-day per week training plan for someone with the following profile: 
Goal: ${goalMap[profile.goal] || profile.goal}
Experience Level: ${experienceMap[profile.experience] || profile.experience}
Session Length: ${profile.session_length} minutes per session
Equipment: ${equipmentMap[profile.equipment] || profile.equipment}
Preferred Split: ${splitMap[profile.preferred_split] || profile.preferred_split}
${profile.injuries ? `Injuries/Limitations: ${profile.injuries}` : ""}

Generate a complete training plan in JSON format with this exact structure:
{
  "overview": {
    "goal": "brief description of the training goal",
    "frequency": "X days per week",
    "split": "training split name",
    "notes": "important notes about the program (2-3 sentences)"
  },
  "weeklySchedule": [
    {
      "day": "Monday",
      "focus": "muscle group or focus area",
      "exercises": [
        {
          "name": "Exercise Name",
          "sets": 4,
          "reps": "6-8",
          "rest": "2-3 min",
          "rpe": 8,
          "notes": "form cues or tips (optional)",
          "alternatives": ["Alternative 1", "Alternative 2"]
        }
      ]
    }
  ],
  "progression": "detailed progression strategy (2-3 sentences explaining how to progress)"
}

  Requirements:
  - Create exactly ${profile.days_per_week} workout days
  - Each workout should fit within ${profile.session_length} minutes
  - Include 4-6 exercises per workout
  - RPE (Rate of Perceived Exertion) should be 6-9
  - Include compound movements for beginners/intermediate, advanced can have more isolation
  - Match the preferred split type: ${profile.preferred_split}
  - ${profile.injuries ? `Avoid exercises that could aggravate: ${profile.injuries}` : ""}
  - Provide exercise alternatives where appropriate
  - Make it progressive and suitable for ${experienceMap[profile.experience] || profile.experience} level
  
  Return ONLY the JSON object (no markdown, no extra text).
  `;
}
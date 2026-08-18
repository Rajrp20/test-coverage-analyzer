import express from "express";
import path from "path";
import { GoogleGenAI } from "@google/genai";
import { createServer as createViteServer } from "vite";
import "dotenv/config";

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));

  const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      }
    }
  });

  // Quota-safe AI helper.
  //
  // Rules:
  // - 1 Gemini request per user action
  // - NO automatic retry for 503
  // - NO automatic retry for 429/quota
  // - Other errors are returned immediately
  //
  // This intentionally prioritizes quota protection over automatic recovery.

  async function generateContentWithRetry(
    prompt: string,
    jsonMode = false
  ) {
    const model = "gemini-3.6-flash";

    const config: any = {
      temperature: 0.05,
    };

    if (jsonMode) {
      config.responseMimeType = "application/json";
    }

    try {
      console.log(`[AI] Sending ONE request to ${model}...`);

      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config,
      });

      if (response?.text) {
        console.log(
          `[AI] Success. Response length: ${response.text.length}`
        );

        return response.text;
      }

      throw new Error("AI returned an empty response.");

    } catch (err: any) {
      const errMsg = err?.message || String(err);
      const lowerMsg = errMsg.toLowerCase();

      console.warn(`[AI] Request failed: ${errMsg}`);

      // --------------------------------------------------
      // QUOTA / RATE LIMIT
      // --------------------------------------------------
      if (
        errMsg.includes("429") ||
        lowerMsg.includes("quota") ||
        errMsg.includes("RESOURCE_EXHAUSTED")
      ) {
        const waitMatch = errMsg.match(/retry in ([\d.]+)s/i);

        const waitSec = waitMatch
          ? Math.max(1, Math.ceil(parseFloat(waitMatch[1])))
          : 30;

        throw new Error(
          `AI rate limit temporarily active. ` +
          `Please wait ${waitSec}s before trying again.`
        );
      }

      // --------------------------------------------------
      // TEMPORARY MODEL UNAVAILABLE
      // --------------------------------------------------
      if (
        errMsg.includes("503") ||
        errMsg.includes("UNAVAILABLE") ||
        lowerMsg.includes("high demand")
      ) {
        throw new Error(
          "AI service is temporarily busy. " +
          "Please try again in a moment."
        );
      }

      // --------------------------------------------------
      // OTHER ERRORS
      // --------------------------------------------------
      throw new Error(
        errMsg ||
        "Failed to generate AI response. Please try again."
      );
    }
  }

  // API routes
  app.post("/api/analyze-test-coverage", async (req, res) => {
    let { 
      existingTestCases, 
      targetFeature, 
      includeBusinessScenarios = true,
      includeTechnicalScenarios = true
    } = req.body;

    if (!existingTestCases || !targetFeature) {
      return res.status(400).json({ error: "Missing existingTestCases or targetFeature" });
    }

    // Default to at least one if both were false
    if (!includeBusinessScenarios && !includeTechnicalScenarios) {
      includeBusinessScenarios = true;
      includeTechnicalScenarios = true;
    }

    try {
      console.log("Analyzing coverage for:", { 
        existingTestCasesLength: existingTestCases.length, 
        targetFeatureLength: targetFeature.length, 
        includeBusinessScenarios,
        includeTechnicalScenarios
      });
      
      let facetFocus = '';
      if (includeBusinessScenarios && includeTechnicalScenarios) {
        facetFocus = `360-DEGREE FULL SPECTRUM (Both Domain/Business Workflows AND Code-Level Technical QA)`;
      } else if (includeBusinessScenarios) {
        facetFocus = `DOMAIN & BUSINESS SPECTRUM (Domain mechanics, workflows, operational environment, security & state integrity)`;
      } else {
        facetFocus = `TECHNICAL & CODE-LEVEL QA SPECTRUM (Input validation, boundary tests, HTTP/runtime errors, API sync)`;
      }

      const prompt = `
You are a Principal Software Quality Assurance Architect and Test Automation Lead.
Perform a DEFINITIVE, ANTI-DUPLICATE, SINGLE-PASS TEST COVERAGE GAP ANALYSIS for the given TARGET FEATURE SCOPE by cross-referencing it against the EXISTING TEST CASES.

FOCUS SPECTRUM: ${facetFocus}

TARGET FEATURE SCOPE:
---
${targetFeature}
---

EXISTING TEST CASES:
---
${existingTestCases}
---

CRITICAL AUDIT RULES (STRICT NON-REPETITION & 100% SATURATION):

1. STRICT CROSS-EXAMINATION & ANTI-DUPLICATION:
   - First, carefully read every single test case in EXISTING TEST CASES.
   - If an existing test case already tests a requirement or scenario (e.g. valid flow, invalid input, draft deletion, discount limits, token expiration, ABS braking, hydroplaning, rate limiting, error codes, concurrency), that requirement is 100% COVERED.
   - DO NOT repeat, reword, or rephrase any scenario that is already tested in EXISTING TEST CASES. Emitting a duplicate or slightly reworded scenario is a critical failure.

2. 100% COVERAGE & ZERO-GAP CONVERGENCE:
   - If the EXISTING TEST CASES already covers the functional, edge case, and error paths of the TARGET FEATURE SCOPE (or if the user has merged previously identified scenarios into EXISTING TEST CASES):
     * You MUST set "isFullyCovered": true
     * You MUST set "coveragePercentage": 100
     * You MUST set "uncoveredTestCases": ""
     * You MUST set "uncoveredAreas": []
     * Mark all subsystems with "status": "covered" and "coveredDimensions" equal to "totalDimensions"
   - DO NOT hallucinate endless out-of-scope features or nitpick artificial gaps to prevent 100% check. Once the stated feature scope is tested, the suite is 100% complete.

3. SINGLE-RUN DISCOVERY FOR GENUINE GAPS ONLY:
   - Only return test scenarios for functional or technical dimensions in TARGET FEATURE SCOPE that have ZERO test cases in EXISTING TEST CASES.

OUTPUT FORMAT:
Return a single valid JSON object strictly matching this schema:
{
  "isFullyCovered": false,
  "coveragePercentage": 45,
  "totalIdentifiedDimensions": 10,
  "subsystems": [
    {
      "name": "Powertrain & Torque Delivery",
      "status": "covered",
      "totalDimensions": 2,
      "coveredDimensions": 2
    },
    {
      "name": "Braking & ABS Systems",
      "status": "partial",
      "totalDimensions": 3,
      "coveredDimensions": 1,
      "uncoveredSummary": "Emergency braking at terminal velocity & thermal fade"
    }
  ],
  "coveredAreas": [
    "Powertrain engine throttle curves and gear ratio transitions",
    "Basic straight-line deceleration"
  ],
  "uncoveredAreas": [
    "Emergency high-speed braking and ABS lockup prevention"
  ],
  "uncoveredTestCases": "- **[Core Domain Logic] Braking & ABS Dynamics**: Test emergency deceleration from top speed to 0 with ABS active - Prevents wheel lockup and preserves directional control",
  "recommendations": [
    {
      "category": "core",
      "categoryLabel": "Core Domain Logic",
      "title": "Braking Distance QA",
      "advice": "Verify thermal brake fade under sustained high-speed deceleration."
    }
  ]
}

Note: If isFullyCovered is true, uncoveredTestCases MUST be "", uncoveredAreas MUST be [], and coveragePercentage MUST be 100. Output ONLY raw JSON.
`;

      const resultText = await generateContentWithRetry(prompt, true);
      console.log("Gemini response length:", resultText.length);

      // Attempt to parse JSON response safely
      let uncoveredTestCases = '';
      let recommendations: any[] = [];
      let isFullyCovered = false;
      let coveragePercentage: number | null = null;
      let coveredAreas: string[] = [];
      let uncoveredAreas: string[] = [];
      let subsystems: any[] = [];
      let totalIdentifiedDimensions: number | null = null;

      try {
        let jsonStr = resultText.trim();
        // Remove markdown ```json ... ``` wrapper if present
        if (jsonStr.startsWith("```json")) {
          jsonStr = jsonStr.substring(7);
        } else if (jsonStr.startsWith("```")) {
          jsonStr = jsonStr.substring(3);
        }
        if (jsonStr.endsWith("```")) {
          jsonStr = jsonStr.substring(0, jsonStr.length - 3);
        }
        jsonStr = jsonStr.trim();

        const parsed = JSON.parse(jsonStr);
        if (typeof parsed.uncoveredTestCases === 'string') {
          uncoveredTestCases = parsed.uncoveredTestCases.trim();
        }
        if (Array.isArray(parsed.recommendations)) {
          recommendations = parsed.recommendations;
        }
        if (typeof parsed.isFullyCovered === 'boolean') {
          isFullyCovered = parsed.isFullyCovered;
        }
        if (typeof parsed.coveragePercentage === 'number') {
          coveragePercentage = Math.min(100, Math.max(0, Math.round(parsed.coveragePercentage)));
        }
        if (typeof parsed.totalIdentifiedDimensions === 'number') {
          totalIdentifiedDimensions = parsed.totalIdentifiedDimensions;
        }
        if (Array.isArray(parsed.coveredAreas)) {
          coveredAreas = parsed.coveredAreas.filter((s: any) => typeof s === 'string' && s.trim().length > 0);
        }
        if (Array.isArray(parsed.uncoveredAreas)) {
          uncoveredAreas = parsed.uncoveredAreas.filter((s: any) => typeof s === 'string' && s.trim().length > 0);
        }
        if (Array.isArray(parsed.subsystems)) {
          subsystems = parsed.subsystems;
        }

        // Programmatic Deduplication & Saturation Cross-Check
        const existingLower = existingTestCases.toLowerCase();
        const existingLines = existingTestCases
          .split('\n')
          .map(l => l.replace(/^[-*•\d.)\s]+/, '').trim().toLowerCase())
          .filter(l => l.length > 5);

        if (uncoveredTestCases) {
          const scenarioLines = uncoveredTestCases.split('\n').filter(l => l.trim().length > 0);
          const filteredScenarios: string[] = [];

          for (const line of scenarioLines) {
            // Extract clean title or text
            const cleanLine = line.replace(/^[-*•\d.)\s]+/, '').replace(/\[.*?\]/g, '').replace(/\*\*/g, '').trim().toLowerCase();
            const titleMatch = line.match(/\*\*(.*?)\*\*/);
            const titleText = titleMatch ? titleMatch[1].replace(/\[.*?\]/g, '').trim().toLowerCase() : '';

            // Check if existing tests already mention this title or have strong similarity
            let isDuplicate = false;
            if (titleText && titleText.length > 4 && existingLower.includes(titleText)) {
              isDuplicate = true;
            } else if (cleanLine.length > 8 && existingLower.includes(cleanLine.substring(0, Math.min(cleanLine.length, 30)))) {
              isDuplicate = true;
            } else {
              // Word token overlap check against existing test lines
              const words = cleanLine.split(/\W+/).filter(w => w.length > 3 && !['test', 'verify', 'check', 'with', 'from', 'when', 'that', 'this', 'then'].includes(w));
              if (words.length >= 3) {
                for (const exLine of existingLines) {
                  const matchCount = words.filter(w => exLine.includes(w)).length;
                  if (matchCount / words.length >= 0.7) {
                    isDuplicate = true;
                    break;
                  }
                }
              }
            }

            if (!isDuplicate) {
              filteredScenarios.push(line);
            }
          }

          if (filteredScenarios.length === 0) {
            // All suggested scenarios were already in existing tests!
            isFullyCovered = true;
            uncoveredTestCases = '';
            coveragePercentage = 100;
            uncoveredAreas = [];
            if (subsystems.length > 0) {
              subsystems = subsystems.map(s => ({
                ...s,
                status: 'covered',
                coveredDimensions: s.totalDimensions,
                uncoveredSummary: undefined
              }));
            }
          } else {
            uncoveredTestCases = filteredScenarios.join('\n');
          }
        }

        // If explicitly fully covered or uncoveredTestCases has no actual bullet points
        if (isFullyCovered || uncoveredTestCases.toLowerCase().includes("no uncovered") || uncoveredTestCases.toLowerCase().includes("no missing") || uncoveredTestCases.length === 0) {
          isFullyCovered = true;
          uncoveredTestCases = '';
          coveragePercentage = 100;
          uncoveredAreas = [];
          if (subsystems.length > 0) {
            subsystems = subsystems.map(s => ({
              ...s,
              status: 'covered',
              coveredDimensions: s.totalDimensions,
              uncoveredSummary: undefined
            }));
          }
        }
      } catch (parseErr) {
        console.warn("Could not parse AI response as JSON, fallback extraction", parseErr);
        uncoveredTestCases = resultText;
        if (uncoveredTestCases.toLowerCase().includes("no uncovered") || uncoveredTestCases.toLowerCase().includes("no missing")) {
          isFullyCovered = true;
          uncoveredTestCases = '';
          coveragePercentage = 100;
        }
      }

      res.json({ 
        uncoveredTestCases, 
        recommendations,
        isFullyCovered,
        coveragePercentage,
        coveredAreas,
        uncoveredAreas,
        subsystems,
        totalIdentifiedDimensions
      });
    } catch (error: any) {
      console.error("Error calling Gemini API:", error);
      res.status(500).json({ error: error?.message || "The AI model is currently busy. Please try again." });
    }
  });

  // API endpoint for generating AI test data, mock payloads, API responses, and database fixtures
  app.post("/api/generate-test-data", async (req, res) => {
    const { scenarioTitle, scenarioDescription } = req.body;
    if (!scenarioTitle) {
      return res.status(400).json({ error: "Missing scenarioTitle" });
    }

    try {
      const prompt = `
You are a Senior Quality Assurance & Data Engineering Expert.
Generate realistic test data, mock API payloads (JSON request/response), and SQL database fixtures for the following test scenario:

Scenario Title: ${scenarioTitle}
Description: ${scenarioDescription}

Please provide:
1. Mock API Request Payload (JSON)
2. Expected API Response Payload (JSON)
3. SQL Database Fixtures / Seed Data
4. Edge Case Test Values (boundary numbers, special characters, null values)

Format the output clearly with markdown headers and code blocks.
      `;

      const testDataText = await generateContentWithRetry(prompt);
      res.json({ testData: testDataText });
    } catch (error: any) {
      console.error("Error generating test data:", error);
      res.status(500).json({ error: error?.message || "Failed to generate test data." });
    }
  });

  // API endpoint for generating Gherkin BDD Feature file
  app.post("/api/generate-gherkin", async (req, res) => {
    const { targetFeature, uncoveredTestCases } = req.body;
    if (!targetFeature || !uncoveredTestCases) {
      return res.status(400).json({ error: "Missing targetFeature or uncoveredTestCases" });
    }

    try {
      const prompt = `
You are an expert QA Automation Architect.
Based on the following feature scope and identified uncovered test scenarios, write a professional Gherkin BDD Feature file (.feature format) with Feature, Background, Scenario, Given, When, Then steps.

FEATURE SCOPE:
---
${targetFeature}
---

UNCOVERED SCENARIOS TO INCLUDE:
---
${uncoveredTestCases}
---

Output valid Gherkin syntax only, wrapped in markdown code block or plain text.
      `;

      const gherkinText = await generateContentWithRetry(prompt);
      res.json({ gherkin: gherkinText });
    } catch (error: any) {
      console.error("Error generating Gherkin:", error);
      res.status(500).json({ error: error?.message || "Failed to generate Gherkin feature file." });
    }
  });

  // API endpoint for generating automated test code
  app.post("/api/generate-test-code", async (req, res) => {
    const { scenarioTitle, scenarioDescription } = req.body;
    if (!scenarioTitle) {
      return res.status(400).json({ error: "Missing scenarioTitle" });
    }

    try {
      const prompt = `
You are a Senior Software Engineer in Test.
Write a clean, robust automated test script (using Jest and TypeScript or Playwright) for the following test scenario:

Scenario Title: ${scenarioTitle}
Description: ${scenarioDescription}

Provide production-ready test code with proper mocks, assertions, and descriptive comments.
      `;

      const codeText = await generateContentWithRetry(prompt);
      res.json({ testCode: codeText });
    } catch (error: any) {
      console.error("Error generating test code:", error);
      res.status(500).json({ error: error?.message || "Failed to generate test code." });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();

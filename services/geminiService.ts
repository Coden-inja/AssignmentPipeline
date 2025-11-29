import { GoogleGenAI, Type } from "@google/genai";
import { Solution, ImageRatio } from "../types";

// Helper to get AI instance. We create it fresh to ensure we pick up the latest API key
const getAI = () => new GoogleGenAI({ apiKey: process.env.API_KEY });

export const extractAndSolveQuestions = async (
  questionFileBase64: string,
  mimeType: string
): Promise<Solution[]> => {
  const ai = getAI();
  
  // Using Flash for fast, efficient solving (Free tier friendly)
  const modelId = "gemini-2.5-flash"; 

  const prompt = `
    You are an expert tutor. 
    1. Analyze the provided document (which may be a PDF or image of a question paper).
    2. Extract each question individually.
    3. Solve each question step-by-step. Keep the solution concise but complete.
    4. Return the result strictly as a JSON array.
  `;

  const response = await ai.models.generateContent({
    model: modelId,
    contents: {
      parts: [
        { inlineData: { mimeType, data: questionFileBase64 } },
        { text: prompt }
      ]
    },
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            questionNumber: { type: Type.STRING },
            questionText: { type: Type.STRING },
            solutionText: { type: Type.STRING }
          },
          required: ["questionNumber", "questionText", "solutionText"]
        }
      }
    }
  });

  if (!response.text) {
    throw new Error("No response from Gemini");
  }

  try {
    const data = JSON.parse(response.text);
    return data.map((item: any, index: number) => ({
      ...item,
      id: `sol-${index}-${Date.now()}`
    }));
  } catch (e) {
    console.error("Failed to parse JSON", e);
    throw new Error("Failed to parse solutions from AI response.");
  }
};

export const generateHandwrittenImage = async (
  solution: Solution,
  handwritingSampleBase64: string,
  ratio: ImageRatio
): Promise<string> => {
  const ai = getAI();
  // Using Gemini 2.5 Flash Image (Nano Banana) for image generation
  const modelId = "gemini-2.5-flash-image";

  const prompt = `
    Create an image of a piece of paper with the following text written on it.
    The handwriting MUST match the style of the provided reference image.
    
    Text to write:
    "${solution.solutionText}"

    Guidelines:
    - Use the provided reference image to mimic the ink color, pen thickness, and handwriting quirks (slant, spacing, letter shapes).
    - The output should look like a photograph of a real handwritten page.
    - Include subtle natural imperfections like slight pressure variations or a very minor ink blot to make it look human.
    - Do not include the question text, only the solution.
    - Ensure the text is legible.
  `;

  try {
    const response = await ai.models.generateContent({
      model: modelId,
      contents: {
        parts: [
          { text: prompt },
          // Reference image for style
          { inlineData: { mimeType: "image/jpeg", data: handwritingSampleBase64 } } 
        ]
      },
      config: {
        imageConfig: {
          aspectRatio: ratio
        }
      }
    });

    // Check parts for the image
    const candidates = response.candidates;
    if (candidates && candidates.length > 0) {
      for (const part of candidates[0].content.parts) {
        if (part.inlineData) {
          return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
        }
      }
    }
    throw new Error("No image generated.");
  } catch (error) {
    console.error("Image generation error", error);
    throw error;
  }
};

export const editGeneratedImage = async (
  imageBase64: string,
  editPrompt: string
): Promise<string> => {
  const ai = getAI();
  // Using Nano Banana (Gemini 2.5 Flash Image) for fast edits
  const modelId = "gemini-2.5-flash-image";

  const prompt = `Edit this image: ${editPrompt}. Maintain the handwritten style and paper texture.`;

  try {
    const response = await ai.models.generateContent({
      model: modelId,
      contents: {
        parts: [
          { inlineData: { mimeType: "image/png", data: imageBase64 } }, // Assuming PNG/JPEG from previous step
          { text: prompt }
        ]
      }
    });

     const candidates = response.candidates;
    if (candidates && candidates.length > 0) {
      for (const part of candidates[0].content.parts) {
        if (part.inlineData) {
          return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
        }
      }
    }
    throw new Error("No edited image returned.");
  } catch (error) {
     console.error("Image edit error", error);
     throw error;
  }
};
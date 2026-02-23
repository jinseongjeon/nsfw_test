import { OpenAI } from 'openai';
import { NextResponse } from 'next/server';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export async function POST(req: Request) {
  try {
    const { image, categories } = await req.json();

    if (!image) {
      return NextResponse.json({ error: 'Image is required' }, { status: 400 });
    }

    // OpenAI Moderation API call
    const response = await openai.moderations.create({
      model: 'omni-moderation-latest',
      input: [
        {
          type: 'image_url',
          image_url: {
            url: image, // base64 encoded image
          },
        },
      ],
    });

    const result = response.results[0];
    
    // Custom Logic based on user-provided categories and thresholds
    const customResults = Object.keys(categories).map((key) => {
      const score = result.category_scores[key as keyof typeof result.category_scores] || 0;
      const threshold = categories[key].threshold;
      const enabled = categories[key].enabled;
      
      return {
        category: key,
        score,
        threshold,
        enabled,
        passed: !enabled || score < threshold,
      };
    });

    const isFlagged = customResults.some(res => res.enabled && !res.passed);

    return NextResponse.json({
      original: result,
      customResults,
      flagged: isFlagged,
    });
  } catch (error: any) {
    console.error('Moderation Error:', error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}

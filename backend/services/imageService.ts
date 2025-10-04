import { db } from '../db';
import dedent from 'dedent';
import { imageGenerationAgent } from '../ai/agents';
import { DEFAULT_IMAGE_URL, MeasureFunction } from '../utils';

// Helper function to validate personality ID
const isValidPersonalityId = (id: any): id is string => {
  return typeof id === 'string' && id.length > 0 && id !== 'undefined';
};

// Helper function to serve default image
function serveDefaultImage() {
  const B64_PREFIX = 'data:image/svg+xml;base64,';
  const base64Data = DEFAULT_IMAGE_URL.substring(B64_PREFIX.length);
  const buffer = Buffer.from(base64Data, 'base64');
  return new Response(buffer, { headers: { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'public, max-age=10' } });
}

// Helper function to generate image using DALL-E
async function generateImage(prompt: string): Promise<Buffer | null> {
  try {
    if (!process.env.FAL_KEY) {
      console.warn('No FAL API key provided, skipping image generation');
      return null;
    }

    // Submit request to FAL
    const submitResponse = await fetch("https://queue.fal.run/rundiffusion-fal/rundiffusion-photo-flux", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Key ${process.env.FAL_KEY}`,
      },
      body: JSON.stringify({
        prompt,
        image_size: "landscape_16_9", // 16:9 landscape for better character portraits
        num_inference_steps: 28,
        guidance_scale: 3.5,
        num_images: 1,
        output_format: "png",
        photo_lora_scale: 0.75
      }),
    });

    if (!submitResponse.ok) {
      console.error('Fal AI submit request failed:', submitResponse.status, await submitResponse.text());
      return null;
    }

    const { request_id } = await submitResponse.json();

    // Poll for result
    let result = null;
    let attempts = 0;
    const maxAttempts = 360; // 6 minutes

    while (attempts < maxAttempts) {
      const statusResponse = await fetch(
        `https://queue.fal.run/rundiffusion-fal/rundiffusion-photo-flux/requests/${request_id}/status`,
        {
          headers: {
            "Authorization": `Key ${process.env.FAL_KEY}`,
          },
        }
      );

      if (statusResponse.ok) {
        const status = await statusResponse.json();
        const lowerCaseStatus = status.status?.toLowerCase() || '';

        if (lowerCaseStatus === 'completed') {
          if (status.result?.images?.[0]?.url) {
            result = status.result;
            break;
          }

          const resultResponse = await fetch(
            `https://queue.fal.run/rundiffusion-fal/rundiffusion-photo-flux/requests/${request_id}`,
            {
              headers: {
                "Authorization": `Key ${process.env.FAL_KEY}`,
              },
            }
          );

          if (!resultResponse.ok) {
            console.error('Fal AI result fetch failed:', resultResponse.status, await resultResponse.text());
            break;
          }

          result = await resultResponse.json();
          break;
        } else if (status.status === 'failed' || status.status === 'error') {
          console.error('Fal AI generation failed:', status);
        } else {
          console.log(`Fal AI status for ${request_id}: ${status.status} (${attempts + 1}/${maxAttempts})`);
        }
      }

      attempts++;
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    if (!result) {
      console.error(`Fal AI polling timed out or failed for request ${request_id} after`, maxAttempts, 'attempts.');
    }

    if (result?.images?.[0]?.url) {
      const imageResponse = await fetch(result.images[0].url);
      return Buffer.from(await imageResponse.arrayBuffer());
    }
    return null;
  } catch (err) {
    console.error('Image generation failed:', err);
    return null;
  }
}

// Async image generation for personalities
export async function generateImageAsync(personalityId: string, prompt: string, measure: MeasureFunction) {
  await measure(async (m) => {
    let personality: any;

    const markGeneratingJobsAsFailed = async (p: any) => {
      if (!p || !p.image_jobs) return;
      await m(async () => {
        const jobs = p.image_jobs.find({ status: 'generating' });
        if (jobs) {
          for (const job of jobs) job.update({ status: 'failed' });
        }
      }, 'Mark jobs as failed').catch((e) => console.error("Error marking jobs as failed:", e));
    };

    try {
      personality = await m(() => db.personalities.get({ id: personalityId }), 'Get personality for image generation');
      if (!personality || !personality.image_jobs) throw new Error(`Personality ${personalityId} or its relations not found`);

      // Clear any existing failed or stuck jobs
      await m(() => {
        const existingJobs = personality.image_jobs.find({ status: { $in: ['generating', 'pending'] } });
        if (existingJobs) {
          for (const job of existingJobs) job.delete();
        }
      }, 'Clear existing image jobs');

      // Create new job
      await m(() => personality.image_jobs.insert({ status: 'generating', created_at: new Date() }), 'Create new image job');

      const imageBlob = await m(() => generateImage(prompt), 'Generate image with Fal.ai');

      if (imageBlob) {
        await m(() => personality.update({ imageBlob }), 'Save image blob to personality');
        const jobs = personality.image_jobs.find({ status: 'generating' });
        if (jobs) for (const job of jobs) job.update({ status: 'completed' });
      } else {
        console.warn(`Failed to generate image blob for personality ${personalityId}, but continuing...`);
        await markGeneratingJobsAsFailed(personality);
      }
    } catch (error) {
      console.error(`Error in generateImageAsync for personality ${personalityId}:`, error);
      await markGeneratingJobsAsFailed(personality);
    }
  }, `generateImageAsync for personality ${personalityId}`);
}

export async function handlePersonalityImage(req: Request, measure: MeasureFunction, path: string) {
  const personalityId = path.split('/')[3];

  if (!isValidPersonalityId(personalityId)) {
    return serveDefaultImage();
  }

  try {
    const personality = await measure(() => db.personalities.get({ id: personalityId }), `Get personality data for image: ${personalityId}`);

    if (!personality) {
      return serveDefaultImage();
    }
    // If we have an image blob, serve it

    if (personality.imageBlob) {
      const contentLength = personality.imageBlob.length;
      if (contentLength === 0) {
        return serveDefaultImage();
      }

      return new Response(personality.imageBlob, {
        headers: {
          'Content-Type': 'image/png',
          'Cache-Control': 'public, max-age=86400',
          'Content-Length': contentLength.toString()
        }
      });
    }

    // Check for existing jobs
    const imageJobs = personality.image_jobs?.find({ $sortBy: 'created_at:desc' }) || [];
    const imageJob = imageJobs[0];

    const recentFailure = imageJob &&
      imageJob.status === 'failed' &&
      (new Date().getTime() - new Date(imageJob.created_at).getTime()) < 5 * 60 * 1000; // 5 min cooldown

    const jobTimeout = imageJob &&
      (imageJob.status === 'pending' || imageJob.status === 'generating') &&
      (new Date().getTime() - new Date(imageJob.created_at).getTime()) > 2 * 60 * 1000; // 2 min timeout

    // Start generation if needed
    if (!imageJob || jobTimeout || (imageJob.status === 'failed' && !recentFailure)) {
      if (recentFailure) {
        return serveDefaultImage();
      }

      // Start async generation
      measure(async (m) => {
        // Clear old jobs
        await m(async () => {
          const oldJobs = personality.image_jobs?.find() || [];
          for (const job of oldJobs) {
            job.delete();
          }
        }, 'Clear old jobs');
        // Create pending job

        await m(async () => {
          personality.image_jobs?.insert({ status: 'pending', created_at: new Date() });
        }, 'Mark as pending');
        // Generate prompt

        const imagePromptResult = await m(async () => {
          return await imageGenerationAgent.run({
            name: personality.name,
            description: personality.shortDescription,
            location: personality.location || 'unknown',
          });
        }, `Generate image prompt for ${personality.name}`);
        // Start generation

        await generateImageAsync(personalityId, imagePromptResult.imagePrompt, m);
      }, `Trigger image generation for ${personalityId}`).catch(error => {
        console.error('Failed to trigger image generation:', error);
      });
    }

    return serveDefaultImage();
  } catch (error) {
    console.error('Error serving personality image:', error);
    return serveDefaultImage();
  }
}



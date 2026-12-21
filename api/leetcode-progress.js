// Vercel Serverless Function: Fetch public LeetCode solved progress by username (no extension required)

const LEETCODE_GRAPHQL_URL = "https://leetcode.com/graphql";

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,OPTIONS,POST");
  res.setHeader(
    "Access-Control-Allow-Headers",
    "X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version"
  );

  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") {
    return res.status(405).json({ success: false, error: "Method not allowed. Use POST." });
  }

  try {
    const cleanUsername = String(req.body?.username || "").trim().replace(/^@/, "");
    if (!cleanUsername || !/^[a-zA-Z0-9_-]{1,64}$/.test(cleanUsername)) {
      return res.status(400).json({
        success: false,
        error: "Please enter a valid LeetCode username.",
      });
    }

    const gqlRes = await fetch(LEETCODE_GRAPHQL_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Referer: "https://leetcode.com/",
      },
      body: JSON.stringify({
        query: `query publicUserProgress($username: String!, $limit: Int!) {
          matchedUser(username: $username) {
            username
            submitStats {
              acSubmissionNum {
                difficulty
                count
              }
            }
          }
          recentAcSubmissionList(username: $username, limit: $limit) {
            title
            titleSlug
          }
        }`,
        variables: { username: cleanUsername, limit: 100 },
      }),
    });

    if (!gqlRes.ok) {
      return res.status(502).json({
        success: false,
        error: "Could not reach LeetCode right now. Please try again in a moment.",
      });
    }

    const json = await gqlRes.json().catch(() => null);
    const matchedUser = json?.data?.matchedUser;
    if (!matchedUser) {
      return res.status(404).json({
        success: false,
        error: `LeetCode user "${cleanUsername}" was not found.`,
      });
    }

    const items = json?.data?.recentAcSubmissionList || [];
    const slugs = Array.from(new Set(items.map((i) => i.titleSlug?.toLowerCase()).filter(Boolean)));
    const titles = Array.from(new Set(items.map((i) => i.title).filter(Boolean)));
    const totalAll =
      matchedUser.submitStats?.acSubmissionNum?.find((x) => x.difficulty === "All")?.count || 0;

    return res.status(200).json({
      success: true,
      username: matchedUser.username,
      totalSolvedOnProfile: totalAll,
      capturedCount: slugs.length,
      leetcode: {
        username: matchedUser.username,
        slugs,
        titles,
        capturedAt: new Date().toISOString(),
      },
    });
  } catch (err) {
    console.error("LeetCode public sync error:", err);
    return res.status(500).json({
      success: false,
      error: err.message || "Failed to fetch LeetCode progress.",
    });
  }
}

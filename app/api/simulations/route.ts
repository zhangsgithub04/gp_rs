import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '../../../lib/mongodb';
import Simulation from '../../../lib/models/simulation';
import { GraphState, buildGraphKey } from '../../../lib/graph';

/** GET /api/simulations         — list recent simulations (no key param)
 *  GET /api/simulations?key=... — look up a single cached simulation */
export async function GET(req: NextRequest) {
  try {
    const key = req.nextUrl.searchParams.get('key');

    await connectDB();

    if (!key) {
      // Return the 50 most-recent simulations for the history panel
      const docs = await Simulation.find({})
        .sort({ createdAt: -1 })
        .limit(50)
        .select('graphKey initialGraph result createdAt')
        .lean();
      return NextResponse.json({ simulations: docs });
    }

    const doc = await Simulation.findOne({ graphKey: key }).lean();
    if (!doc) {
      return NextResponse.json({ found: false }, { status: 404 });
    }

    return NextResponse.json({ found: true, result: doc.result });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

/** POST /api/simulations — save a new simulation result */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json() as { initialGraph: GraphState; result: object };
    const { initialGraph, result } = body;

    if (!initialGraph || !result) {
      return NextResponse.json({ error: 'Missing fields' }, { status: 400 });
    }

    const graphKey = buildGraphKey(initialGraph);

    await connectDB();

    // Upsert so concurrent requests don't cause duplicates
    await Simulation.findOneAndUpdate(
      { graphKey },
      { $setOnInsert: { graphKey, initialGraph, result } },
      { upsert: true, new: true },
    );

    return NextResponse.json({ saved: true, key: graphKey });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

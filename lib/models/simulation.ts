import mongoose, { Schema, Document, Model } from 'mongoose';

export interface ISimulation extends Document {
  /** Canonical key: sorted vertex IDs + sorted edge list — used for dedup lookup */
  graphKey: string;
  /** Full initial graph state (vertices + edges) */
  initialGraph: object;
  /** Full simulation result (generations, cycleStart, cycleLength) */
  result: object;
  createdAt: Date;
}

const SimulationSchema = new Schema<ISimulation>(
  {
    graphKey: { type: String, required: true, unique: true, index: true },
    initialGraph: { type: Schema.Types.Mixed, required: true },
    result: { type: Schema.Types.Mixed, required: true },
  },
  { timestamps: true },
);

const Simulation: Model<ISimulation> =
  mongoose.models.Simulation ||
  mongoose.model<ISimulation>('Simulation', SimulationSchema);

export default Simulation;

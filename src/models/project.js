import mongoose from "mongoose";

const TreeNodeSchema = new mongoose.Schema(
  {
    path: { type: String, required: true, maxlength: 300 },
    type: { type: String, enum: ["file", "folder"], required: true },
  },
  { _id: false }
);

const ProjectSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    key: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },

    description: {
      type: String,
      default: "",
      trim: true,
    },

    // The team lead. Only the owner can edit project details, manage the
    // team, create / assign / delete issues and approve reviews.
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // Developers who can see the project and work on issues assigned to them.
    memberIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
      default: [],
    },

    techStack: {
      type: [{ type: String, trim: true, maxlength: 40 }],
      default: [],
    },

    // Flat list of { path, type } entries for the structure diagram.
    treeNodes: {
      type: [TreeNodeSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

ProjectSchema.index(
  { ownerId: 1, key: 1 },
  { unique: true }
);

ProjectSchema.index({ memberIds: 1 });

export default mongoose.models.Project ||
  mongoose.model("Project", ProjectSchema);

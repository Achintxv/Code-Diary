import mongoose from "mongoose";

const IssueSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },

    // Section 1 - the problem (written by the lead; read-only for members)
    description: {
      type: String,
      default: "",
      trim: true,
    },

    // Section 2 - solution approach: what changed and how it worked
    solution: {
      type: String,
      default: "",
      trim: true,
    },

    // Section 3 - lesson learned
    lessonLearned: {
      type: String,
      default: "",
      trim: true,
    },

    status: {
      type: String,
      enum: ["open", "in-progress", "in-review", "closed"],
      default: "open",
    },

    priority: {
      type: String,
      enum: ["low", "medium", "high", "critical"],
      default: "medium",
    },

    // File the issue lives in, e.g. "src/app/page.js". Used to pin the issue
    // on the project structure diagram.
    filePath: {
      type: String,
      default: "",
      trim: true,
      maxlength: 300,
    },

    assigneeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    // Lead's feedback when changes are requested during review.
    reviewNote: {
      type: String,
      default: "",
      trim: true,
    },

    submittedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    completedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      required: true,
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

IssueSchema.index({
  projectId: 1,
  createdAt: -1,
});

IssueSchema.index({
  projectId: 1,
  status: 1,
});

IssueSchema.index({
  projectId: 1,
  assigneeId: 1,
});

export default mongoose.models.Issue || mongoose.model("Issue", IssueSchema);

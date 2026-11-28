import mongoose from "mongoose";

const UserSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    password: {
      type: String,
      required: true,
    },

    // "lead" | "developer".
    // Intentionally has no schema default: accounts created before roles
    // existed have no value and are resolved to "lead" by resolveRole().
    role: {
      type: String,
      enum: ["lead", "developer"],
    },

    // Personal colour (#rrggbb) shown on issues assigned to this user.
    color: {
      type: String,
      match: /^#[0-9a-fA-F]{6}$/,
    },
  },
  {
    timestamps: true,
  }
);

export default mongoose.models.User ||
  mongoose.model("User", UserSchema);

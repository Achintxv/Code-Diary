import { NextResponse } from "next/server";

import { connectDB } from "@/lib/db";
import User from "@/models/user";
import { getCurrentUser } from "@/lib/auth";
import { isValidColor } from "@/lib/roles";
import { selfUser } from "@/lib/serializers";

export async function GET(request) {
  try {
    const user = await getCurrentUser(request);

    if (!user) {
      return NextResponse.json(
        {
          success: false,
          message: "Not authenticated",
        },
        { status: 401 }
      );
    }

    return NextResponse.json({
      success: true,
      user: selfUser(user),
    });
  } catch (error) {
    console.error("Auth check error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Authentication check failed",
      },
      { status: 500 }
    );
  }
}

export async function PATCH(request) {
  try {
    const user = await getCurrentUser(request);

    if (!user) {
      return NextResponse.json(
        { success: false, message: "Not authenticated" },
        { status: 401 }
      );
    }

    const body = await request.json();

    if (!isValidColor(body.color)) {
      return NextResponse.json(
        { success: false, message: "Color must look like #3b82f6" },
        { status: 400 }
      );
    }

    await connectDB();

    const updated = await User.findByIdAndUpdate(
      user._id,
      { color: body.color.toLowerCase() },
      { new: true }
    ).lean();

    return NextResponse.json({
      success: true,
      user: selfUser(updated),
    });
  } catch (error) {
    console.error("Update profile error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to update profile" },
      { status: 500 }
    );
  }
}

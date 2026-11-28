import { NextResponse } from "next/server";

export function ok(data = {}, status = 200) {
  return NextResponse.json({ success: true, ...data }, { status });
}

export function fail(message, status = 400) {
  return NextResponse.json({ success: false, message }, { status });
}

export const unauthorized = () => fail("Unauthorized", 401);
export const forbidden = (message = "You do not have permission to do that") =>
  fail(message, 403);
export const notFound = (message = "Not found") => fail(message, 404);

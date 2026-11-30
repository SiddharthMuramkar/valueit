import { NextResponse } from "next/server";
import type { SignInProxy } from "./sign-in-contract";

export const signInProxy: SignInProxy = () => NextResponse.next();

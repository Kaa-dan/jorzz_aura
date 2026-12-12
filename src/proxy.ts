import { NextResponse, type NextRequest } from "next/server";
import { adminHost, SESSION_COOKIE, verifySession } from "@/lib/session-token";

// Host-based routing:
//   jorzzaura.com/...             -> storefront; /admin/* returns 404
//   admin.jorzzaura.com/admin/... -> admin panel, login required; nothing else is served there
// URLs keep the /admin prefix on purpose: Server Action redirects are rendered
// without passing through this proxy, so a rewrite here would break them.
// Admin pages and actions also check the session themselves (see requireAdmin).

export async function proxy(req: NextRequest) {
  const host = (req.headers.get("host") ?? "").toLowerCase();
  const { pathname } = req.nextUrl;

  if (host !== adminHost()) {
    if (pathname === "/admin" || pathname.startsWith("/admin/")) {
      return new NextResponse("Not found", { status: 404 });
    }
    return NextResponse.next();
  }

  // Admin subdomain serves only the admin panel.
  if (pathname === "/") return redirectTo(req, "/admin");
  if (pathname !== "/admin" && !pathname.startsWith("/admin/")) {
    return new NextResponse("Not found", { status: 404 });
  }

  const session = await verifySession(req.cookies.get(SESSION_COOKIE)?.value);
  const isLogin = pathname === "/admin/login";
  if (!session && !isLogin) return redirectTo(req, "/admin/login");
  if (session && isLogin) return redirectTo(req, "/admin");

  const res = NextResponse.next();
  res.headers.set("X-Robots-Tag", "noindex, nofollow");
  return res;
}

function redirectTo(req: NextRequest, pathname: string) {
  const url = req.nextUrl.clone();
  url.pathname = pathname;
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpe?g|svg|webp|avif|ico|txt|xml)$).*)"],
};

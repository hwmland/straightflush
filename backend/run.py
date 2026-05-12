import argparse
import os

import uvicorn


def main() -> None:
    parser = argparse.ArgumentParser(description="StraightFlush Planning Poker Server")
    parser.add_argument(
        "--organizer-pwd",
        type=str,
        default=None,
        help="Organizer password for creating sessions (overrides ORGANIZER_PWD env var)",
    )
    parser.add_argument(
        "--spy-pwd",
        type=str,
        default=None,
        help="Spy password for viewing live stats (overrides SPY_PWD env var)",
    )
    parser.add_argument("--host", type=str, default="127.0.0.1", help="Bind host")
    parser.add_argument("--port", type=int, default=8000, help="Bind port")
    parser.add_argument("--reload", action="store_true", help="Enable auto-reload")
    args = parser.parse_args()

    if args.organizer_pwd:
        os.environ["ORGANIZER_PWD"] = args.organizer_pwd

    if args.spy_pwd:
        os.environ["SPY_PWD"] = args.spy_pwd

    if not os.environ.get("ORGANIZER_PWD"):
        parser.error("Organizer password is required. Use --organizer-pwd or set ORGANIZER_PWD env var.")

    uvicorn.run("app.main:app", host=args.host, port=args.port, reload=args.reload)


if __name__ == "__main__":
    main()

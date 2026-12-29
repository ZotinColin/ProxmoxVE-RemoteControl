"""Reserve the next stable version within the serialized main release workflow."""
import json
import os
from pathlib import Path
import re
import subprocess


def parse(value):
    if not re.fullmatch(r"(0|[1-9][0-9]*)(\.(0|[1-9][0-9]*)){2}", value):
        raise ValueError(f"Invalid stable version {value}")
    major, minor, patch = map(int, value.split("."))
    if major >= 2100 or minor >= 1000 or patch >= 1000:
        raise ValueError(f"Version outside Android versionCode range: {value}")
    return major * 1_000_000 + minor * 1000 + patch


def next_version(base, tags):
    previous = max((tag for tag in tags if re.fullmatch(r"v\d+\.\d+\.\d+", tag)),
                   key=lambda tag: parse(tag[1:]), default="")
    code = max(parse(base), parse(previous[1:]) + 1 if previous else 1)
    version = f"{code // 1_000_000}.{code // 1000 % 1000}.{code % 1000}"
    assert parse(version) == code
    return {"version": version, "code": code, "previous": previous}


if __name__ == "__main__":
    tags = subprocess.check_output(["git", "tag", "--list", "v*"], text=True).splitlines()
    base = json.loads(Path("package.json").read_text())["version"]
    result = next_version(base, tags)
    print(result)
    with open(os.environ["GITHUB_OUTPUT"], "a") as output:
        for key, value in result.items():
            print(f"{key}={value}", file=output)

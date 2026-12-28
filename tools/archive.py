"""Package versioned inputs and partitioned, typed accounting data for GitHub Releases."""

import sys, subprocess, hashlib, json, zipfile, shutil
import duckdb
from audit_data import root, cache


def partition(dest):
    con = duckdb.connect()
    source = cache / "facts.csv.gz"
    con.execute("SET threads = 1")
    con.execute(
        """CREATE TABLE facts AS SELECT * REPLACE (
     year::INTEGER AS year, month::INTEGER AS month, value::DECIMAL(30,6) AS value,
     real_2025::DECIMAL(30,6) AS real_2025)
     FROM read_csv(?,header=true,all_varchar=true)""",
        [str(source)],
    )
    n = con.execute("SELECT count(*) FROM facts").fetchone()[0]
    if n < 100000:
        raise ValueError("Check fact coverage")
    folder = dest / "facts"
    if folder.exists():
        shutil.rmtree(folder)
    folder.mkdir()
    con.execute(
        "COPY facts TO ? (FORMAT parquet, COMPRESSION zstd, PARTITION_BY (year))",
        [str(folder)],
    )
    con.execute(
        "CREATE TABLE checkfacts AS SELECT * FROM read_parquet(?,hive_partitioning=true)",
        [str(folder / "*/*.parquet")],
    )
    if con.execute("SELECT count(*) FROM checkfacts").fetchone()[0] != n:
        raise ValueError("Lost rows")
    if con.execute(
        "SELECT * FROM facts EXCEPT ALL SELECT COLUMNS(*) FROM checkfacts ORDER BY ALL LIMIT 1".replace(
            "COLUMNS(*)",
            ",".join(
                '"' + r[0] + '"' for r in con.execute("describe facts").fetchall()
            ),
        )
    ).fetchone():
        raise ValueError("Parquet roundtrip")
    con.close()
    return n


def build(base):
    dest = root / ".cache/release"
    dest.mkdir(exist_ok=True, parents=True)
    n = partition(dest)
    files = {}
    for folder in ["api", "data", "oversikt", "rapporter"]:
        for f in sorted((root / folder).rglob("*")):
            if f.is_file():
                files[f.relative_to(root).as_posix()] = f
    files["tools/eurostat.json.gz"] = root / "tools/eurostat.json.gz"
    for f in sorted((dest / "facts").rglob("*.parquet")):
        files[f.relative_to(dest).as_posix()] = f
    current = json.loads((root / "api/index.json").read_bytes())
    prev = {}
    if base:
        old = subprocess.run(
            ["git", "show", base + ":api/index.json"], capture_output=True, cwd=root
        )
        if old.returncode == 0:
            prev = json.loads(old.stdout)["files"]
    changes = {
        k: [prev.get(k), current["files"].get(k)]
        for k in sorted(set(prev) | set(current["files"]))
        if prev.get(k) != current["files"].get(k)
    }
    manifest = {k: hashlib.sha256(v.read_bytes()).hexdigest() for k, v in files.items()}
    summary = dict(
        version=current["version"],
        facts=n,
        comparison=base if prev else None,
        changed=changes,
        sha256=manifest,
    )
    asset = dest / "offentlige-data.zip"
    with zipfile.ZipFile(asset, "w", compression=zipfile.ZIP_DEFLATED) as z:
        z.writestr("manifest.json", json.dumps(summary, indent=2))
        for k, path in files.items():
            z.write(path, k)
    with zipfile.ZipFile(asset) as z:
        assert all(
            hashlib.sha256(z.read(k)).hexdigest() == v for k, v in manifest.items()
        )
    digest = hashlib.sha256(asset.read_bytes()).hexdigest()
    (dest / "SHA256SUMS").write_text(digest + "  " + asset.name + "\n")
    print(n, "rows", len(files), "files", len(changes), "changed", digest)


if __name__ == "__main__":
    build(sys.argv[1] if len(sys.argv) > 1 else "")

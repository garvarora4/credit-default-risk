"""Run every numbered query in this folder with DuckDB.

Usage: python sql/run_queries.py
Prints each result and saves it to outputs/sql/<query name>.csv.
"""
from pathlib import Path

import duckdb
import pandas as pd

SQL_DIR = Path(__file__).resolve().parent
ROOT = SQL_DIR.parent
CSV = ROOT / "data" / "UCI_Credit_Card.csv"
OUT = ROOT / "outputs" / "sql"


def connect():
    con = duckdb.connect()
    con.execute((SQL_DIR / "00_setup.sql").read_text().replace("$CSV", str(CSV).replace("'", "''")))
    return con


def run_all(con=None) -> dict[str, pd.DataFrame]:
    con = con or connect()
    paths = sorted(p for p in SQL_DIR.glob("0*.sql") if p.name != "00_setup.sql")
    return {p.stem: con.execute(p.read_text()).df() for p in paths}


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for name, table in run_all().items():
        table.to_csv(OUT / f"{name}.csv", index=False)
        print(f"\n{name}\n{table.to_string(index=False)}")

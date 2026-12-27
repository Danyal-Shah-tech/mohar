"""The analysis service. It reads an order file in memory, answers with a report and keeps nothing."""

from __future__ import annotations

import logging
from datetime import UTC, datetime
from typing import Annotated

from fastapi import FastAPI, File, Form, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, NonNegativeInt, ValidationError

from mohar.columns import Mapping
from mohar.problems import FileProblem
from mohar.report import report_for

MAX_BYTES = 4_000_000  # Vercel stops request bodies at 4.5 MB, so leave room for the form around the file

app = FastAPI(title="Mohar analysis", docs_url=None, redoc_url=None, openapi_url=None)
log = logging.getLogger("mohar")


class Columns(BaseModel):
    model_config = ConfigDict(extra="forbid")

    customer: NonNegativeInt | None = None
    date: NonNegativeInt | None = None
    amount: NonNegativeInt | None = None
    order: NonNegativeInt | None = None
    phone: NonNegativeInt | None = None
    email: NonNegativeInt | None = None
    quantity: NonNegativeInt | None = None
    unit_price: NonNegativeInt | None = None
    currency: NonNegativeInt | None = None
    status: NonNegativeInt | None = None
    cancelled: NonNegativeInt | None = None


@app.get("/api/analyse")
def ready() -> dict[str, bool]:
    """The page calls this when someone reaches for a file, so the service is awake by the time they drop it."""
    return {"ready": True}


@app.post("/api/analyse")
def analyse(
    file: Annotated[UploadFile, File()],
    columns: Annotated[str | None, Form(max_length=1000)] = None,
    day_first: Annotated[bool | None, Form()] = None,
) -> JSONResponse:
    data = file.file.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise FileProblem("too_big", "This file is over 4 MB. Export a shorter period, or save an Excel file as CSV.")
    try:
        mapping = Mapping(**Columns.model_validate_json(columns).model_dump()) if columns else None
    except ValidationError as error:
        raise FileProblem("columns", "Those columns aren't in this file. Choose them again.") from error
    return _answer(report_for(data, datetime.now(UTC).date(), mapping, day_first))


def _answer(content: dict, status: int = 200) -> JSONResponse:
    return JSONResponse(content, status, headers={"Cache-Control": "no-store"})


@app.exception_handler(FileProblem)
def file_problem(_request, problem: FileProblem) -> JSONResponse:
    return _answer({"status": "problem", "code": problem.code, "message": problem.message}, 422)


@app.exception_handler(RequestValidationError)
def bad_request(_request, _error) -> JSONResponse:
    return _answer({"status": "problem", "code": "no_file", "message": "Choose a file first."}, 422)


@app.exception_handler(Exception)
def unexpected(_request, error: Exception) -> JSONResponse:
    log.error("analysis failed: %s", type(error).__name__)  # the type only: messages can quote customer data
    return _answer(
        {
            "status": "problem",
            "code": "unexpected",
            "message": "This file couldn't be read. Try saving it as CSV and upload it again.",
        },
        500,
    )

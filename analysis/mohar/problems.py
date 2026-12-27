"""One error type for anything the shop owner can fix, written in words they can act on."""


class FileProblem(Exception):
    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message

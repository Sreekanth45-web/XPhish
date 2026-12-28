
import math
import re
import ipaddress
from collections import Counter
from urllib.parse import urlsplit, parse_qsl

import tldextract

SUSPICIOUS_KEYWORDS = (
    "login", "signin", "verify", "account",
    "secure", "update", "password", "confirm",
    "banking", "wallet", "payment", "recover",
    "authenticate", "credential", "reset"
)

SUSPICIOUS_EXTENSIONS = (
    ".exe", ".zip", ".rar", ".apk",
    ".scr", ".bat", ".msi", ".js",
    ".vbs", ".cmd"
)

public_extractor = tldextract.TLDExtract(
    suffix_list_urls=(),
    include_psl_private_domains=False
)

def is_valid_url(url):
    if not isinstance(url, str):
        return False
    url = url.strip()
    if not url:
        return False
    try:
        parsed = urlsplit(url)
        return (
            parsed.scheme.lower() in ["http", "https"]
            and bool(parsed.hostname)
            and not any(char.isspace() for char in url)
        )
    except ValueError:
        return False

def recover_url(url):
    if not isinstance(url, str):
        return None
    url = url.strip()
    if url.lower() in ["", "offline", "nan", "none", "null"]:
        return None
    if is_valid_url(url):
        return url
    if url.startswith("//"):
        candidate = "http:" + url
        if is_valid_url(candidate):
            return candidate
    elif not re.match(r"^[a-zA-Z][a-zA-Z0-9+.-]*://", url):
        candidate = "http://" + url
        try:
            hostname = urlsplit(candidate).hostname
            if hostname and "." in hostname and is_valid_url(candidate):
                return candidate
        except ValueError:
            return None
    return None

def calculate_entropy(text):
    if not text:
        return 0.0
    counts = Counter(text)
    length = len(text)
    return -sum(
        (count / length) * math.log2(count / length)
        for count in counts.values()
    )

def extract_url_features(url, parsed_url=None):
    url = str(url).strip()

    if parsed_url is None:
        parsed_url = recover_url(url)

    if parsed_url is None:
        raise ValueError("URL cannot be parsed")

    parsed = urlsplit(parsed_url)
    hostname = parsed.hostname or ""
    path = parsed.path
    query = parsed.query
    url_lower = url.lower()

    try:
        ipaddress.ip_address(hostname)
        has_ip = 1
    except ValueError:
        has_ip = 0

    extracted = public_extractor(hostname)

    if has_ip:
        tld_length = 0
        subdomain_count = 0
    else:
        tld_length = len(
            extracted.suffix.split(".")[-1]
        ) if extracted.suffix else 0

        subdomain_count = len([
            part for part in extracted.subdomain.split(".") if part
        ])

    digit_count = sum(c.isdigit() for c in url)
    letter_count = sum(c.isalpha() for c in url)
    special_count = sum(not c.isalnum() for c in url)
    denominator = max(len(url), 1)

    return {
        "url_length": len(url),
        "domain_length": len(hostname),
        "path_length": len(path),
        "query_length": len(query),
        "tld_length": tld_length,
        "dot_count": url.count("."),
        "hyphen_count": url.count("-"),
        "underscore_count": url.count("_"),
        "slash_count": url.count("/"),
        "question_count": url.count("?"),
        "equal_count": url.count("="),
        "at_count": url.count("@"),
        "ampersand_count": url.count("&"),
        "percent_count": url.count("%"),
        "digit_count": digit_count,
        "letter_count": letter_count,
        "special_char_count": special_count,
        "digit_ratio": digit_count / denominator,
        "letter_ratio": letter_count / denominator,
        "special_char_ratio": special_count / denominator,
        "url_entropy": calculate_entropy(url),
        "subdomain_count": subdomain_count,
        "has_ip_address": has_ip,
        "https_flag": int(url_lower.startswith("https://")),
        "has_hyphen_in_domain": int("-" in hostname),
        "suspicious_keyword_count": sum(
            keyword in url_lower for keyword in SUSPICIOUS_KEYWORDS
        ),
        "query_param_count": len(
            parse_qsl(query, keep_blank_values=True)
        ),
        "path_segment_count": len([
            segment for segment in path.split("/") if segment
        ]),
        "url_token_count": len(
            re.findall(r"[a-zA-Z0-9]+", url)
        ),
        "suspicious_file_extension": int(
            path.lower().endswith(SUSPICIOUS_EXTENSIONS)
        )
    }

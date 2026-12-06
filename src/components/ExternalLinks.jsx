import React from "react";
import { Link } from "react-router-dom";
import GitHubIcon from "@mui/icons-material/GitHub";
import OpenInBrowserIcon from "@mui/icons-material/OpenInBrowser";

// Paths that stay on this site (e.g. /roads) use the router. Everything else
// opens in a new tab.
const isAppPath = (href) =>
  typeof href === "string" && href.startsWith("/") && !href.includes(".");

const ExternalLinks = ({ githubLink, openLink, name }) => {
  const suffix = name ? ` for ${name}` : "";
  const openIcon = (
    <OpenInBrowserIcon
      sx={{
        fontSize: 25,
        color: "inherit",
      }}
    />
  );

  return (
    <span className="external-links">
      {githubLink && (
        <a
          className="github-icon"
          href={githubLink}
          aria-label={`Source code on GitHub${suffix}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          <GitHubIcon
            sx={{
              fontSize: 20,
              color: "inherit",
            }}
          />
        </a>
      )}
      {openLink &&
        (isAppPath(openLink) ? (
          <Link
            className="open-icon"
            to={openLink}
            aria-label={`Open${name ? ` ${name}` : ""}`}
          >
            {openIcon}
          </Link>
        ) : (
          <a
            className="open-icon"
            href={openLink}
            aria-label={`Open${name ? ` ${name}` : ""} in a new tab`}
            target="_blank"
            rel="noopener noreferrer"
          >
            {openIcon}
          </a>
        ))}
    </span>
  );
};

export default ExternalLinks;

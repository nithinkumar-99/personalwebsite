import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import "../styles/Projects.css";
import FolderOpenRoundedIcon from "@mui/icons-material/FolderOpenRounded";
import FadeInSection from "./FadeInSection";
import { Carousel } from "react-bootstrap";
import ExternalLinks from "./ExternalLinks";
import { github, links, spotlight, spotlightRepos } from "../data/site";

const isAppPath = (href) =>
  typeof href === "string" && href.startsWith("/") && !href.includes(".");

const CACHE_KEY = `repos:${github}:v4`;

// Reads public repositories straight from GitHub, so a repository shows up
// here as soon as it is made public. Forks are left out.
function useGithubRepos() {
  const [repos, setRepos] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem(CACHE_KEY)) || [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    let cancelled = false;
    fetch(
      `https://api.github.com/users/${github}/repos?per_page=100&sort=pushed`
    )
      .then((res) => (res.ok ? res.json() : Promise.reject(res.status)))
      .then((data) => {
        if (cancelled || !Array.isArray(data)) return;
        const skip = spotlightRepos.map((name) => name.toLowerCase());
        const next = data
          .filter((repo) => !repo.fork && !repo.archived)
          .filter((repo) => !skip.includes(repo.full_name.toLowerCase()))
          .sort((a, b) => {
            // Fixed front of the grid, then newest push.
            const rank = (name) =>
              name === "personalwebsite"
                ? 0
                : name === "united-trip-planner"
                  ? 1
                  : 2;
            const ra = rank(a.name);
            const rb = rank(b.name);
            if (ra !== rb) return ra - rb;
            return (
              new Date(b.pushed_at).getTime() - new Date(a.pushed_at).getTime()
            );
          })
          .map((repo) => ({
            name: repo.name,
            desc: repo.description || "",
            techStack: repo.language || "",
            link: repo.html_url,
            // The repository behind this site would only link back here.
            open: repo.name === "personalwebsite" ? "" : repo.homepage || "",
          }));
        setRepos(next);
        sessionStorage.setItem(CACHE_KEY, JSON.stringify(next));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  return repos;
}

const Projects = () => {
  const repos = useGithubRepos();
  const many = spotlight.length > 1;

  return (
    <div id="projects">
      <div className="section-header ">
        <h2 className="section-title">/ software</h2>
        <a
          href={links.github}
          className="explore-link"
          target="_blank"
          rel="noopener noreferrer"
        >
          View all projects
        </a>
      </div>
      <div className="spotlight-projects-desktop">
        <Carousel interval={null} controls={many} indicators={many}>
          {spotlight.map((project) => {
            const open = project.open || project.link;
            const image = (
              <img
                className="d-block w-100"
                src={project.image}
                alt={project.title}
              />
            );
            return (
              <Carousel.Item key={project.title}>
                {isAppPath(open) ? (
                  <Link to={open} className="spotlight-image-link">
                    {image}
                  </Link>
                ) : (
                  <a
                    href={open}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="spotlight-image-link"
                  >
                    {image}
                  </a>
                )}
                <Carousel.Caption>
                  <h3>
                    {isAppPath(open) ? (
                      <Link to={open}>{project.title}</Link>
                    ) : (
                      <a
                        href={open}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {project.title}
                      </a>
                    )}
                  </h3>
                  <div>
                    {project.desc}
                    <div className="techStack">{project.techStack}</div>
                  </div>
                  <ExternalLinks
                    githubLink={project.link}
                    openLink={project.open}
                    name={project.title}
                  />
                </Carousel.Caption>
              </Carousel.Item>
            );
          })}
        </Carousel>
      </div>

      <div className="spotlight-projects-mobile">
        {spotlight.map((project, i) => (
          <FadeInSection key={project.title} delay={(i + 1) * 100 + "ms"}>
            <div className="projects-card">
              <div className="card-header">
                <div className="folder-icon">
                  <FolderOpenRoundedIcon sx={{ fontSize: 35 }} />
                </div>
                <ExternalLinks
                  githubLink={project.link}
                  openLink={project.open}
                    name={project.title}
                />
              </div>

              {isAppPath(project.open || project.link) ? (
                <Link
                  to={project.open || project.link}
                  className="project-card-link"
                >
                  <div className="card-title">{project.title}</div>
                  <div className="spotlight-mobile-image">
                    <img src={project.image} alt={project.title} />
                  </div>
                </Link>
              ) : (
                <a
                  href={project.open || project.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="project-card-link"
                >
                  <div className="card-title">{project.title}</div>
                  <div className="spotlight-mobile-image">
                    <img src={project.image} alt={project.title} />
                  </div>
                </a>
              )}
              <div className="card-desc">{project.desc}</div>
              <div className="card-tech">{project.techStack}</div>
            </div>
          </FadeInSection>
        ))}
      </div>

      {repos.length > 0 && (
        <div className="project-container">
          <ul className="projects-grid">
            {repos.map((repo, i) => (
              <FadeInSection key={repo.name} delay={(i + 1) * 100 + "ms"}>
                <li className="projects-card">
                  <div className="card-header">
                    <div className="folder-icon">
                      <FolderOpenRoundedIcon sx={{ fontSize: 35 }} />
                    </div>
                    <ExternalLinks
                      githubLink={repo.link}
                      openLink={repo.open}
                      name={repo.name}
                    />
                  </div>

                  <div className="card-title">{repo.name}</div>
                  <div className="card-desc">{repo.desc}</div>
                  <div className="card-tech">{repo.techStack}</div>
                </li>
              </FadeInSection>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export default Projects;

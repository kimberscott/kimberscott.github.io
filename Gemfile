source "https://rubygems.org"

# GitHub Pages builds the live site with its own pinned gem versions
# (https://pages.github.com/versions/), not with this file. This is only for
# previewing locally: `bundle install`, then `bundle exec jekyll serve`.
#
# We depend on Jekyll and the plugins the site uses directly, rather than on the
# `github-pages` gem, which pulls in dozens of unused packages (and their
# security advisories). Keep the Jekyll version in step with GitHub Pages.
gem "jekyll", "~> 3.10.0"
gem "kramdown-parser-gfm"
gem "webrick"

group :jekyll_plugins do
  gem "jekyll-feed"
  gem "jekyll-redirect-from"
  gem "jekyll-sitemap"
end

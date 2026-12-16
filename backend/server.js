const express = require("express");
const app = express();
app.listen(3000, () => {
  console.log("Campuslink serveris paleistas!");
});
app.get("/api/activities", (req, res) => {
    res.json([]);
});

/// Saraso gavimas pagrindiniam puslapiui

app.get("/api/activities", async (req, res) => {
  try {
    const { data, error } = await supabase.from("activities").select(`id, title, description, category, location, date, author_id`)
    .order("created_at", { ascending: false }); //jog pirmumas butu naujausiam
    if (error) {
      console.error("Supabase DB klaida:", error);
      return res.status(500).json({
        error: "Įvyko klaida gaunant skelbimus!",
        details: error.message
      });
    }
    return res.status(200).json(data || []);
  } catch (err) {
    console.error("Serverio klaida:", err);
    return res.status(500).json({
      error: "Įvyko serverio klaida!"
      });
    }
});

/// Skelbimo kurimo meniu 

require("dotenv").config();
const cors = require("cors");
const { createClient } = require("@supabase/supabase-js");

app.use(cors());
app.use(express.json());

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_KEY
);

app.post("/api/activities", async (req, res) => {
  const { title, location, description, date, time } = req.body;

  if (!title || !location || !description || !date || !time){
    return res.status(400).json({
      error: "Visi laukai turi būti užpildyti!"
    })
  }

  const{data, error}=await supabase.from("activities").insert([
    {
    title: title.trim(),
    location: location.trim(),
    description: description.trim(),
    date_time: `${date} ${time}`,
    }
  ])
  .select();
  if (error){
    return res.status(400).json({ error: error.message});
  }

  res.status(201).json(data[0]);
  });

  /// Naujo skelbimo kurimas

  app.post("/api/activities", async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({
          error: "Neprisijungęs vartotojas negali sukurti skelbimo!"
        });
      }
      const token = authHeader.slice("Bearer ".length);
      const { data: { user }, error: authError } = await supabase.auth.getUser(token);
      if (authError || !user) {
        return res.status(401).json({
          error: "Neteisingas arba pasibaigęs prisijungimo raktas!"
        });
    }
    const { title, description, category, location, date, time } = req.body;
    if (!title || typeof title !== "string" || title.trim().length < 3) {
      return res.status(400).json({
        error: "Pavadinimas turi būti bent 3 simbolių ilgio!"
      });
    }
    if (!description || typeof description !== "string" || description.trim().length == 0) {
      return res.status(400).json({
        error: "Aprašymas negali būti tuščias!"
      });
    }
    if (!category || typeof category !== "string") {
      return res.status(400).json({
        error: "Kategorija turi būti nurodyta!"
      });
    }
    const newActivity = { title: title.trim(), 
      description: description.trim(), 
      category: category.trim(),
      location: location ? location.trim() : null,
      date: date || null,
      author_id: user.id,
    };
    const { data, error: dbError } = await supabase.from("activities").insert([newActivity]).select("id").single();
    if (dbError) {
      console.error("Supabase DB klaida:", dbError);
      return res.status(500).json({
        error: "Įvyko klaida kuriant skelbimą!",
        details: dbError.message
      });
    }
    return res.status(201).json({
      message: "Skelbimas sėkmingai sukurtas!",
      id: data.id
    });
    } catch (err) {
      console.error("Serverio klaida:", err);
      return res.status(500).json({
        error: "Įvyko serverio klaida!"
      });
    }
  });

  /// Skelbimu gavimas pagal id 

  app.get("/api/activities/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const uudiRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!uudiRegex.test(id)) {
        return res.status(400).json({
          error: "Neteisingas skelbimo ID formatas!"
        });
      }
      const { data, error } =await supabase.from("activities").select(`id, title, description, category, location, date, author_id`).eq("id", id).maybeSingle();
      if (error){
        console.error("Supabase DB klaida:", error);
        return res.status(500).json({
          error: "Įvyko klaida gaunant skelbimą!",
          details: error.message
        });
      }
      if (!data) {
        return res.status(400).json({
          error: "Skelbimas nerastas!"
        });
      }
      return res.status(200).json(data);
    } catch (err) {
      console.error("Serverio klaida:", err);
      return res.status(500).json({
        error: "Įvyko serverio klaida!"
      });
    }
  });

/// Studentu irasu funkcijos

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const VALID_POST_TYPES = new Set([
  "survey",
  "project_help",
  "work_help",
]);

// Patikrina prisijungusi vartotoja ir prideda jo duomenis prie uzklausos.
async function requireAuthenticatedUser(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      error: "Privaloma prisijungti."
    });
  }

  const token = authHeader.slice("Bearer ".length);
  const { data, error } = await supabase.auth.getUser(token);

  if (error || !data.user) {
    return res.status(401).json({
      error: "Neteisinga arba pasibaigusi sesija."
    });
  }

  req.user = data.user;
  next();
}

// Patikrina, ar vartotojas yra administratorius.
async function isAdmin(userId) {
  const { data, error } = await supabase
    .from("profiles")
    .select("is_admin")
    .eq("id", userId)
    .maybeSingle();

  if (error) throw error;
  return data?.is_admin === true;
}

// Patikrina ir paruosia studento iraso laukus saugojimui.
function validatePostInput(body) {
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const description =
    typeof body.description === "string" ? body.description.trim() : "";
  const postType = body.postType;
  const surveyUrl =
    typeof body.surveyUrl === "string" ? body.surveyUrl.trim() : "";

  if (title.length < 3) {
    return { error: "Pavadinimas turi būti bent 3 simbolių." };
  }

  if (!description) {
    return { error: "Aprašymas negali būti tuščias." };
  }

  if (!VALID_POST_TYPES.has(postType)) {
    return { error: "Pasirinkite tinkamą įrašo tipą." };
  }

  if (surveyUrl && !/^https?:\/\/\S+$/i.test(surveyUrl)) {
    return { error: "Apklausos nuoroda turi prasidėti http:// arba https://." };
  }

  let deadline = null;
  if (body.deadline) {
    const parsedDeadline = new Date(body.deadline);
    if (Number.isNaN(parsedDeadline.getTime())) {
      return { error: "Nurodykite tinkamą terminą." };
    }
    deadline = parsedDeadline.toISOString();
  }

  return {
    value: {
      post_type: postType,
      title,
      description,
      survey_url: surveyUrl || null,
      deadline,
    },
  };
}

// Prideda autoriaus profilio duomenis prie studentu irasu saraso.
async function addPostAuthors(posts) {
  const authorIds = [...new Set(posts.map((post) => post.author_id).filter(Boolean))];

  if (authorIds.length === 0) {
    return posts.map((post) => ({ ...post, authorProfile: null }));
  }

  const { data: profiles, error } = await supabase
    .from("profiles")
    .select("id, first_name, last_name, avatar_url, cover_image_url, school, study_year, study_or_profession, phone_number")
    .in("id", authorIds);

  if (error) throw error;

  const profilesById = new Map(
    (profiles || []).map((profile) => [profile.id, profile])
  );

  return posts.map((post) => ({
    ...post,
    authorProfile: profilesById.get(post.author_id) || null,
  }));
}

/// Studentu irasu sarasas - naujausi irasai rodomi pirma.

app.get("/api/student-posts", async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("student_posts")
      .select("id, author_id, post_type, title, description, survey_url, deadline, created_at")
      .order("created_at", { ascending: false });

    if (error) throw error;

    const posts = await addPostAuthors(data || []);
    return res.json(posts);
  } catch (err) {
    console.error("Studentu irasu saraso klaida:", err);
    return res.status(500).json({
      error: "Nepavyko įkelti įrašų.",
      details: err.message
    });
  }
});

/// Vieno studento iraso gavimas pagal ID.

app.get("/api/student-posts/:id", async (req, res) => {
  if (!UUID_REGEX.test(req.params.id)) {
    return res.status(400).json({
      error: "Neteisingas įrašo ID formatas."
    });
  }

  try {
    const { data, error } = await supabase
      .from("student_posts")
      .select("id, author_id, post_type, title, description, survey_url, deadline, created_at")
      .eq("id", req.params.id)
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      return res.status(404).json({
        error: "Įrašas nerastas."
      });
    }

    const [post] = await addPostAuthors([data]);
    return res.json(post);
  } catch (err) {
    console.error("Studento iraso gavimo klaida:", err);
    return res.status(500).json({
      error: "Nepavyko įkelti įrašo.",
      details: err.message
    });
  }
});

/// Naujo studento iraso kurimas - tik prisijungusiems vartotojams.

app.post("/api/student-posts", requireAuthenticatedUser, async (req, res) => {
  const validation = validatePostInput(req.body);
  if (validation.error) {
    return res.status(400).json({
      error: validation.error
    });
  }

  try {
    const { data, error } = await supabase
      .from("student_posts")
      .insert({
        ...validation.value,
        author_id: req.user.id,
      })
      .select("id, author_id, post_type, title, description, survey_url, deadline, created_at")
      .single();

    if (error) throw error;
    return res.status(201).json(data);
  } catch (err) {
    console.error("Studento iraso kurimo klaida:", err);
    return res.status(500).json({
      error: "Nepavyko paskelbti įrašo.",
      details: err.message
    });
  }
});

/// Studento iraso redagavimas - redaguoti gali tik iraso savininkas.

app.put("/api/student-posts/:id", requireAuthenticatedUser, async (req, res) => {
  if (!UUID_REGEX.test(req.params.id)) {
    return res.status(400).json({
      error: "Neteisingas įrašo ID formatas."
    });
  }

  const validation = validatePostInput(req.body);
  if (validation.error) {
    return res.status(400).json({
      error: validation.error
    });
  }

  try {
    const { data: existingPost, error: fetchError } = await supabase
      .from("student_posts")
      .select("author_id")
      .eq("id", req.params.id)
      .maybeSingle();

    if (fetchError) throw fetchError;
    if (!existingPost) {
      return res.status(404).json({
        error: "Įrašas nerastas."
      });
    }
    if (existingPost.author_id !== req.user.id) {
      return res.status(403).json({
        error: "Galite redaguoti tik savo įrašus."
      });
    }

    const { data, error } = await supabase
      .from("student_posts")
      .update(validation.value)
      .eq("id", req.params.id)
      .select("id, author_id, post_type, title, description, survey_url, deadline, created_at")
      .single();

    if (error) throw error;
    return res.json(data);
  } catch (err) {
    console.error("Studento iraso redagavimo klaida:", err);
    return res.status(500).json({
      error: "Nepavyko atnaujinti įrašo.",
      details: err.message
    });
  }
});

/// Studento iraso salinimas - salinti gali savininkas arba administratorius.

app.delete("/api/student-posts/:id", requireAuthenticatedUser, async (req, res) => {
  if (!UUID_REGEX.test(req.params.id)) {
    return res.status(400).json({
      error: "Neteisingas įrašo ID formatas."
    });
  }

  try {
    const { data: existingPost, error: fetchError } = await supabase
      .from("student_posts")
      .select("author_id")
      .eq("id", req.params.id)
      .maybeSingle();

    if (fetchError) throw fetchError;
    if (!existingPost) {
      return res.status(404).json({
        error: "Įrašas nerastas."
      });
    }

    const admin = await isAdmin(req.user.id);
    if (existingPost.author_id !== req.user.id && !admin) {
      return res.status(403).json({
        error: "Neturite teisės pašalinti šio įrašo."
      });
    }

    const { error } = await supabase
      .from("student_posts")
      .delete()
      .eq("id", req.params.id);

    if (error) throw error;
    return res.status(204).send();
  } catch (err) {
    console.error("Studento iraso šalinimo klaida:", err);
    return res.status(500).json({
      error: "Nepavyko pašalinti įrašo.",
      details: err.message
    });
  }
});
